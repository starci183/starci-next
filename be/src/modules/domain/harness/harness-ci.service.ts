import { Injectable, Optional } from "@nestjs/common"
import { IsNull, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectInbox, type Inbox } from "@modules/platform/inbox"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { HarnessError, HarnessErrorCode } from "./errors/harness.error"
import {
    InjectHarnessCiAttestation,
    type HarnessCiAttestationVerifier,
} from "./harness-ci-attestation.port"
import { harnessRunOf, type HarnessCiDelivery, type HarnessCiDocument } from "./harness-ci.policy"
import { buildExperienceOf } from "./harness-experience.policy"
import {
    InjectHarnessExperienceProducer,
    type HarnessExperienceProducer,
} from "./harness-experience.port"
import { HarnessReadService } from "./harness-read.service"
import { HarnessLogEvent } from "./harness.log-events"
import { HarnessBuildBindingEntity } from "./persistence/entities/harness-build-binding.entity"
import { HarnessStageProofEntity } from "./persistence/entities/harness-stage-proof.entity"

/** The inbox source of the CI deliveries to the harness door; the binding and the CI run id are the delivery key. */
const CI_INBOX_SOURCE = "harness-ci"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu

/** What a recorded delivery answers: how many e2e results were stored as proof. */
export interface HarnessCiReceipt {
    /** The results recorded; 0 for a run seen before or with nothing of the bound build. */
    readonly recorded: number
}

@Injectable()
/**
 * The intake of CI runs for /harness builds (owner 2026-11-17: free for everyone, no Project). The workflow of the learner bound
 * repository posts the e2e results of its build with its GitHub Actions OIDC token; the delivery is proof only when GitHub vouches
 * (through the CI attestation port: the token names the bound repository, the commit and the run) and is refused otherwise, so the
 * Action fails instead of recording practice as proof. A result counts when its build is the bound one and its stage and e2e ids
 * belong to the live build; the first time every e2e of the build has a passed attested result the experience engine gets the CV item.
 */
export class HarnessCiService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectLogger() private readonly logger: Logger,
        private readonly reads: HarnessReadService,
        @InjectInbox() private readonly inbox: Inbox,
        @Optional() @InjectHarnessCiAttestation() private readonly attestation?: HarnessCiAttestationVerifier,
        @Optional() @InjectHarnessExperienceProducer() private readonly experiences?: HarnessExperienceProducer,
    ) {}

    /**
     * Records one delivery. The body must be the result document, the binding must exist and GitHub must attest the run; the run is
     * claimed on the inbox first (a repeat answers nothing recorded) and the claim is given back when recording fails, so the
     * Action retry records it.
     */
    async recordRun(delivery: HarnessCiDelivery): Promise<HarnessCiReceipt> {
        const document = harnessRunOf(delivery.rawBody)
        const key = `${delivery.bindingId ?? ""}:${document.runId}`
        if (!(await this.inbox.claim(CI_INBOX_SOURCE, key))) return { recorded: 0 }
        try {
            const binding = await this.bindingOf(delivery.bindingId)
            await this.attest(binding, document, delivery.oidcToken)
            return { recorded: await this.apply(binding, document) }
        } catch (cause) {
            await this.inbox.release(CI_INBOX_SOURCE, key)
            throw cause
        }
    }

    private async bindingOf(bindingId: string | undefined): Promise<HarnessBuildBindingEntity> {
        if (bindingId === undefined || !UUID.test(bindingId)) {
            throw new HarnessError({ code: HarnessErrorCode.CiBindingUnknown })
        }
        const binding = await this.entityManager.findOne(HarnessBuildBindingEntity, {
            where: { bindingId },
        })
        if (binding === null) throw new HarnessError({ code: HarnessErrorCode.CiBindingUnknown })
        return binding
    }

    /** Asks GitHub, through the attestation port, whether it vouches for the run; any other answer is HARNESS_CI_NOT_ATTESTED. */
    private async attest(
        binding: HarnessBuildBindingEntity,
        document: HarnessCiDocument,
        token: string | undefined,
    ): Promise<void> {
        const refused = (reason: string): HarnessError => {
            this.logger.warn(HarnessLogEvent.CiRefused, { reason })
            return new HarnessError({ code: HarnessErrorCode.CiNotAttested })
        }
        if (token === undefined || token === "" || this.attestation === undefined) throw refused("no-token")
        const attestation = await this.attestation.attest({
            token,
            repository: binding.repository,
            repositoryId: binding.repositoryId,
            commit: document.commit,
            runId: document.runId,
        })
        if (attestation.kind !== "attested") throw refused(attestation.reason)
        if (binding.repositoryId === null) {
            await this.entityManager.update(
                HarnessBuildBindingEntity,
                { bindingId: binding.bindingId, repositoryId: IsNull() },
                { repositoryId: attestation.repositoryId },
            )
        }
    }

    private async apply(binding: HarnessBuildBindingEntity, document: HarnessCiDocument): Promise<number> {
        const builds = await this.reads.storedBuilds()
        const build = builds.find((each) => each.id === binding.buildId)
        if (build === undefined) return 0
        const matching = document.results.filter(
            (result) =>
                result.build === build.id &&
                build.stages.some((stage) => stage.id === result.stage && stage.e2e.includes(result.e2e)),
        )
        let recorded = 0
        await eachInOrder(matching, async (result) => {
            const inserted = await this.entityManager
                .createQueryBuilder(HarnessStageProofEntity, "proof")
                .insert()
                .into(HarnessStageProofEntity)
                .values({
                    learnerId: binding.learnerId,
                    buildId: build.id,
                    stageId: result.stage,
                    e2eId: result.e2e,
                    runId: document.runId,
                    passed: result.passed,
                    commitSha: document.commit,
                    bindingId: binding.bindingId,
                    recordedAt: this.clock.now(),
                })
                .orIgnore()
                .returning("e2e_id")
                .execute()
            recorded += Array.isArray(inserted.raw) ? inserted.raw.length : 0
        })
        this.logger.info(HarnessLogEvent.ProofRecorded, { runId: document.runId, buildId: build.id, recorded })
        if (recorded > 0 && this.experiences !== undefined) {
            const params = buildExperienceOf(binding.learnerId, build, await this.reads.proofs(binding.learnerId))
            if (params !== null) await this.experiences.produce(params)
        }
        return recorded
    }
}
