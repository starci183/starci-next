import { Injectable } from "@nestjs/common"
import { IsNull, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectInbox, type Inbox } from "@modules/platform/inbox"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { ProjectError, ProjectErrorCode } from "./errors/project.error"
import { ProjectEntity } from "./persistence/entities/project.entity"
import type { ProjectRow } from "./persistence/project.rows"
import { assertSubscriber } from "./project-access.policy"
import type { EvidenceInput } from "./project.contracts"
import { ProjectLogEvent } from "./project.log-events"
import { conceptIdsOfKind } from "./project-check-set-lookup.policy"
import { ProjectCheckSetService } from "./project-check-set.service"
import { ciRunOf, type CiRun } from "./project-ci.policy"
import { InjectCiAttestation, type CiAttestationVerifier } from "./project-ci-attestation.port"
import { InjectProjectEntitlement, type ProjectEntitlementPort } from "./project-entitlement.port"
import { projectRowOf } from "./project-entity.mapper"
import { ProjectEvidenceService } from "./project-evidence.service"
import type { CiAttestation, CiDelivery, CiReceipt, CiRunReceipt } from "./project-params.contracts"
import { projectKindOf } from "./project-view.mapper"

/** The inbox source of the signed CI deliveries; the CI run id is the delivery key. */
const CI_INBOX_SOURCE = "project-ci"

@Injectable()
/**
 * The intake of signed CI runs (proof): a StarCi GitHub Action posts the tagged tests, e2e flows and probes of a run signed with the
 * project's own secret. `ProjectCiProofService` proves the delivery first; this service records the proved run once per run id, its
 * results join the evidence, and the project is settled.
 */
export class ProjectCiService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectLogger() private readonly logger: Logger,
        @InjectInbox() private readonly inbox: Inbox,
        @InjectProjectEntitlement() private readonly entitlement: ProjectEntitlementPort,
        private readonly evidence: ProjectEvidenceService,
        private readonly checkSet: ProjectCheckSetService,
        @InjectCiAttestation() private readonly attestation: CiAttestationVerifier,
    ) {}

    /**
     * Records one delivery the door proved (`ProjectCiProofService.prove`). The body is read as the result document and its run id is
     * claimed on the inbox first: a run id seen before answers undefined and adds nothing, and a claim is given back when recording
     * fails, so the Action's retry records the run. An attested run's results are proof, a signed-only run's are practice; the
     * project settles once the run is recorded.
     */
    async recordRun(delivery: CiDelivery): Promise<CiRunReceipt> {
        const run = ciRunOf(delivery.rawBody)
        if (!(await this.inbox.claim(CI_INBOX_SOURCE, run.runId))) return
        try {
            const project = await this.projectOf(delivery.project)
            await assertSubscriber(this.entitlement, project.learner_id)
            const receipt = await this.apply(project, run, await this.attest(project, run, delivery.oidcToken))
            if (!receipt.duplicate) await this.evidence.settle(project, [`ci:${project.project_id}:${run.runId}`])
            return receipt
        } catch (cause) {
            await this.inbox.release(CI_INBOX_SOURCE, run.runId)
            throw cause
        }
    }

    /** The project a proved delivery names. */
    private async projectOf(projectId: string | undefined): Promise<ProjectRow> {
        if (projectId === undefined) throw new ProjectError({ code: ProjectErrorCode.CiSignatureInvalid })
        const project = await this.entityManager.findOne(ProjectEntity, { where: { projectId } })
        if (project === null) throw new ProjectError({ code: ProjectErrorCode.CiSignatureInvalid })
        return projectRowOf(project)
    }

    /**
     * Asks GitHub, through the attestation port, whether it vouches for the run: the OIDC token must name the bound repository, the
     * commit and the run id. A run with no token or a project with no bound repository stays signed-only without asking. The
     * repository id GitHub names on the first attested run is recorded, and a later run must name the same one.
     */
    private async attest(project: ProjectRow, run: CiRun, token: string | undefined): Promise<CiAttestation> {
        if (token === undefined || token === "") return { kind: "signed-only", reason: "no-token" }
        const binding = await this.entityManager.findOne(ProjectEntity, {
            select: { githubRepository: true, githubRepositoryId: true },
            where: { projectId: project.project_id },
        })
        const repository = binding?.githubRepository ?? null
        if (binding === null || repository === null) return { kind: "signed-only", reason: "unbound" }
        const attestation = await this.attestation.attest({
            token,
            repository,
            repositoryId: binding.githubRepositoryId,
            commit: run.commit,
            runId: run.runId,
        })
        if (attestation.kind === "attested" && binding.githubRepositoryId === null) {
            await this.entityManager.update(
                ProjectEntity,
                { projectId: project.project_id, githubRepository: repository, githubRepositoryId: IsNull() },
                { githubRepositoryId: attestation.repositoryId },
            )
        }
        if (attestation.kind === "signed-only") {
            this.logger.info(ProjectLogEvent.CiUnattested, { reason: attestation.reason })
        }
        return attestation
    }

    /** Records a claimed run once with its evidence results. */
    private async apply(project: ProjectRow, run: CiRun, attestation: CiAttestation): Promise<CiReceipt> {
        const source = attestation.kind === "attested" ? ("ci" as const) : ("ci-signed" as const)
        const now = this.clock.now()
        const listed = new Set(conceptIdsOfKind(await this.checkSet.current(), projectKindOf(project)))
        const results: ReadonlyArray<EvidenceInput> = run.results
            .filter((result) => listed.has(result.concept))
            .map((result) => ({
                conceptId: result.concept,
                slot: result.slot,
                source,
                passed: result.passed,
                ref: result.ref,
                runId: run.runId,
                commitSha: run.commit,
                detail: {},
                at: now,
            }))
        return this.evidence.recordCiRun({
            projectId: project.project_id,
            runId: run.runId,
            commit: run.commit,
            passed: run.passed,
            attestation: attestation.kind,
            results,
        })
    }
}
