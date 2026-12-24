import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { LessonRunRecordedPayload } from "@modules/events/career"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecordLessonRunCommand } from "../../application/record-lesson-run.command"
import { LessonRunRecordedMessage } from "../../application/record-lesson-run.contracts"

@Injectable()
/** Consumes `career.lesson-run-recorded` and dispatches `RecordLessonRunCommand`. */
export class LessonRunRecordedConsumer implements EventConsumer<LessonRunRecordedPayload> {
    readonly name = "reactor-relay-results-lesson-run"
    readonly event: EventClass<LessonRunRecordedPayload> = LessonRunRecordedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the command once per event id. */
    async handle(delivery: EventDelivery<LessonRunRecordedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecordLessonRunCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
