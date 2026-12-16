import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { PracticeUpdatedPayload } from "@modules/events/learning"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputePracticeSummaryCommand } from "../../application/recompute-practice-summary.command"
import { PracticeUpdatedMessage } from "../../application/recompute-practice-summary.contracts"

@Injectable()
/** Consumes `learning.practice-updated` in `career-worker` and dispatches `RecomputePracticeSummaryCommand`. */
export class PracticeUpdatedConsumer implements EventConsumer<PracticeUpdatedPayload> {
    readonly name = "reactor.career-projections.practice-updated"
    readonly event: EventClass<PracticeUpdatedPayload> = PracticeUpdatedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the practice summary recompute command once per event id. */
    async handle(delivery: EventDelivery<PracticeUpdatedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputePracticeSummaryCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
