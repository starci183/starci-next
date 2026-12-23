import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { HarnessPackPublishedPayload } from "@modules/events/learning"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeCareerHarnessPackCommand } from "../../application/recompute-harness-pack.command"
import { CareerHarnessPackPublishedMessage } from "../../application/recompute-harness-pack.contracts"

@Injectable()
/** Consumes `learning.harness-pack-published` in `career-worker` and dispatches `RecomputeCareerHarnessPackCommand`. */
export class CareerHarnessPackPublishedConsumer implements EventConsumer<HarnessPackPublishedPayload> {
    readonly name = "reactor-career-projections-harness-pack-published"
    readonly event: EventClass<HarnessPackPublishedPayload> = CareerHarnessPackPublishedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the recompute command once per event id. */
    async handle(delivery: EventDelivery<HarnessPackPublishedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeCareerHarnessPackCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
