import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { LessonCatalogUpdatedPayload } from "@modules/events/learning"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeLessonCatalogCommand } from "../../application/recompute-lesson-catalog.command"
import { LessonCatalogUpdatedMessage } from "../../application/recompute-lesson-catalog.contracts"

@Injectable()
/** Consumes `learning.lesson-catalog-updated` in `career-worker` and dispatches `RecomputeLessonCatalogCommand`. */
export class LessonCatalogUpdatedConsumer implements EventConsumer<LessonCatalogUpdatedPayload> {
    readonly name = "reactor-career-projections-lesson-catalog-updated"
    readonly event: EventClass<LessonCatalogUpdatedPayload> = LessonCatalogUpdatedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the lesson catalog recompute command once per event id. */
    async handle(delivery: EventDelivery<LessonCatalogUpdatedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeLessonCatalogCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
