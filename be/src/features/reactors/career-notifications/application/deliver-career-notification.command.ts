import { Command } from "@nestjs/cqrs"
import type { CareerNotificationRequestedPayload } from "@modules/events/career"
import type { PublicExecuteParams } from "@modules/platform/cqrs"
import type { OptionalLinkPayload } from "@modules/platform/event-bus"

/** Request carried by `DeliverCareerNotificationCommand`. */
export interface DeliverCareerNotificationRequest {
    /** Validated payload of the career notification event. */
    readonly payload: OptionalLinkPayload<CareerNotificationRequestedPayload>
    /** Source event identifier used for idempotent delivery. */
    readonly eventId: string
}

/** Delivers a learner notification triggered by a career event. */
export class DeliverCareerNotificationCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<DeliverCareerNotificationRequest>) {
        super()
    }
}
