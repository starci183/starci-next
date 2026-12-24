import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { HarnessResultRecordedPayload } from "@modules/events/career"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecordHarnessResultCommand } from "../../application/record-harness-result.command"
import { HarnessResultRecordedMessage } from "../../application/record-harness-result.contracts"

@Injectable()
/** Consumes `career.harness-result-recorded` and dispatches `RecordHarnessResultCommand`. */
export class HarnessResultRecordedConsumer implements EventConsumer<HarnessResultRecordedPayload> {
    readonly name = "reactor-relay-results-harness"
    readonly event: EventClass<HarnessResultRecordedPayload> = HarnessResultRecordedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the command once per event id. */
    async handle(delivery: EventDelivery<HarnessResultRecordedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecordHarnessResultCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
