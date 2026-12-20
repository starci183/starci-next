import { Command } from "@nestjs/cqrs"
import type { EntitlementRevokedPayload } from "@modules/events/commerce"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeCareerEntitlementRevokeCommand`. */
export interface RecomputeCareerEntitlementRevokeRequest {
    /** Validated payload of the entitlement revoked event. */
    readonly payload: EntitlementRevokedPayload
    /** Source event identifier used for projection idempotency. */
    readonly eventId: string
}

/** Recomputes the career database's learner entitlement projection after an entitlement revocation, in `career-worker`. */
export class RecomputeCareerEntitlementRevokeCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeCareerEntitlementRevokeRequest>) {
        super()
    }
}
