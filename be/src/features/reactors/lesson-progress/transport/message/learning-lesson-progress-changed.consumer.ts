import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { LessonProgressChangedPayload } from "@modules/events/learning"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeLessonProgressCommand } from "../../application/recompute-lesson-progress.command"
import { LessonProgressChangedMessage } from "../../application/recompute-lesson-progress.contracts"

@Injectable()
/** Consumes `learning.lesson-progress-changed` in career-worker and dispatches `RecomputeLessonProgressCommand`. */
export class LessonProgressChangedConsumer implements EventConsumer<LessonProgressChangedPayload> {
    readonly name = "reactor-lesson-progress-changed"
    readonly event: EventClass<LessonProgressChangedPayload> = LessonProgressChangedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the recompute command once per event id. */
    async handle(delivery: EventDelivery<LessonProgressChangedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeLessonProgressCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
