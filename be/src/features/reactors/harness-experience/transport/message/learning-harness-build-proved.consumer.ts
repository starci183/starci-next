import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { HarnessBuildProvedPayload } from "@modules/events/learning"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecordProvedHarnessBuildCommand } from "../../application/record-proved-harness-build.command"
import { HarnessBuildProvedMessage } from "../../application/record-proved-harness-build.contracts"

@Injectable()
/** Consumes `learning.harness-build-proved` and dispatches `RecordProvedHarnessBuildCommand`. */
export class HarnessBuildProvedConsumer implements EventConsumer<HarnessBuildProvedPayload> {
    readonly name = "reactor-harness-experience-build-proved"
    readonly event: EventClass<HarnessBuildProvedPayload> = HarnessBuildProvedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the command once per event id. */
    async handle(delivery: EventDelivery<HarnessBuildProvedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecordProvedHarnessBuildCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
