import { Command } from "@nestjs/cqrs"
import type { EntitlementGrantedPayload } from "@modules/events/commerce"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeCareerEntitlementGrantCommand`. */
export interface RecomputeCareerEntitlementGrantRequest {
    /** Validated payload of the entitlement granted event. */
    readonly payload: EntitlementGrantedPayload
    /** Source event identifier used for projection idempotency. */
    readonly eventId: string
}

/** Recomputes the career database's learner entitlement projection after an entitlement grant, in `career-worker`. */
export class RecomputeCareerEntitlementGrantCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeCareerEntitlementGrantRequest>) {
        super()
    }
}
