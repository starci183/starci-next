import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { HarnessError, HarnessErrorCode } from "./errors/harness.error"
import { InjectHarnessCiAttestation, type HarnessCiAttestationVerifier } from "./harness-ci-attestation.port"
import { harnessRunOf, type HarnessCiDelivery, type HarnessCiDocument } from "./harness-ci.policy"
import { HarnessProofRecordService } from "./harness-proof-record.service"
import { HarnessLogEvent } from "./harness.log-events"
import { HarnessBuildBindingEntity } from "./persistence/entities/harness-build-binding.entity"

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
        @InjectLogger() private readonly logger: Logger,
        @InjectHarnessCiAttestation() private readonly attestation: HarnessCiAttestationVerifier,
        private readonly records: HarnessProofRecordService,
    ) {}

    /**
     * Records one delivery. The body must be the result document, the binding must exist and GitHub must attest the run before
     * anything is written. A repeat of a run records nothing, while one run that reports several bound builds is recorded for each.
     */
    async recordRun(delivery: HarnessCiDelivery): Promise<HarnessCiReceipt> {
        const document = harnessRunOf(delivery.rawBody)
        const binding = await this.bindingOf(delivery.binding)
        const repositoryId = await this.attest(binding, document, delivery.oidcToken)
        const recorded = await this.records.record({ binding, repositoryId, document })
        if (recorded === null) throw this.refused("rebound")
        return { recorded }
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

    /**
     * Asks GitHub, through the attestation port, whether it vouches for the run, and answers the repository id it named. A check
     * that could not be made is HARNESS_CI_ATTESTATION_UNAVAILABLE; any other answer is HARNESS_CI_NOT_ATTESTED.
     */
    private async attest(
        binding: HarnessBuildBindingEntity,
        document: HarnessCiDocument,
        token: string | undefined,
    ): Promise<string> {
        if (token === undefined || token === "") throw this.refused("no-token")
        const attestation = await this.attestation.attest({
            token,
            repository: binding.repository,
            repositoryId: binding.repositoryId,
            commit: document.commit,
            runId: document.runId,
        })
        if (attestation.kind === "attested") return attestation.repositoryId
        throw this.refused(attestation.reason)
    }

    private refused(reason: string): HarnessError {
        this.logger.warn(HarnessLogEvent.CiRefused, { reason })
        return new HarnessError({
            code: reason === "unavailable" ? HarnessErrorCode.CiAttestationUnavailable : HarnessErrorCode.CiNotAttested,
        })
    }
}
