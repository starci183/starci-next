import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { CareerProjectRunAcceptedPayload } from "@modules/events/career"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { CountProjectRunCommand } from "../../application/count-project-run.command"
import { CareerProjectRunAcceptedMessage } from "../../application/count-project-run.contracts"

@Injectable()
/** Consumes `career.project-run-accepted` in `learning-worker` and dispatches `CountProjectRunCommand`. */
export class CareerProjectRunAcceptedConsumer implements EventConsumer<CareerProjectRunAcceptedPayload> {
    readonly name = "reactor-project-streak-run-accepted"
    readonly event: EventClass<CareerProjectRunAcceptedPayload> = CareerProjectRunAcceptedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the count command once per event id; a failure is thrown so the bus delivers the run again. */
    async handle(delivery: EventDelivery<CareerProjectRunAcceptedPayload>): Promise<void> {
        await this.commandBus.execute(
            new CountProjectRunCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
