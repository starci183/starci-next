import { Command } from "@nestjs/cqrs"
import type { EntitlementRevokedPayload } from "@modules/events/commerce"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeEntitlementRevokeCommand`. */
export interface RecomputeEntitlementRevokeRequest {
    /** Validated payload of the entitlement revoked event. */
    readonly payload: EntitlementRevokedPayload
    /** Source event identifier used for projection idempotency. */
    readonly eventId: string
}

/** Recomputes the learner entitlement projection after an entitlement revocation. */
export class RecomputeEntitlementRevokeCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeEntitlementRevokeRequest>) {
        super()
    }
}
