import { Command } from "@nestjs/cqrs"
import type { EntitlementGrantedPayload } from "@modules/events/commerce"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeEntitlementGrantCommand`. */
export interface RecomputeEntitlementGrantRequest {
    /** Validated payload of the entitlement granted event. */
    readonly payload: EntitlementGrantedPayload
    /** Source event identifier used for projection idempotency. */
    readonly eventId: string
}

/** Recomputes the learner entitlement projection after an entitlement grant. */
export class RecomputeEntitlementGrantCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeEntitlementGrantRequest>) {
        super()
    }
}
