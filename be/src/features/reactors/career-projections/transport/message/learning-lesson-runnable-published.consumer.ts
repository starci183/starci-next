import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { LessonRunnablePublishedPayload } from "@modules/events/learning"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeCareerLessonRunnableCommand } from "../../application/recompute-lesson-runnable.command"
import { CareerLessonRunnablePublishedMessage } from "../../application/recompute-lesson-runnable.contracts"

@Injectable()
/** Consumes `learning.lesson-runnable-published` in `career-worker` and dispatches `RecomputeCareerLessonRunnableCommand`. */
export class CareerLessonRunnablePublishedConsumer implements EventConsumer<LessonRunnablePublishedPayload> {
    readonly name = "reactor.career-projections.lesson-runnable-published"
    readonly event: EventClass<LessonRunnablePublishedPayload> = CareerLessonRunnablePublishedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the recompute command once per event id. */
    async handle(delivery: EventDelivery<LessonRunnablePublishedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeCareerLessonRunnableCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
