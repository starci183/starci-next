import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { AccountDisabledPayload } from "@modules/events/identity"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeLearningDisabledAccountCommand } from "../../application/recompute-disabled-account.command"
import { LearningAccountDisabledMessage } from "../../application/recompute-disabled-account.contracts"

@Injectable()
/** Consumes `identity.account-disabled` in learning-worker under a name of its own, so every service gets every event. */
export class LearningAccountDisabledConsumer implements EventConsumer<AccountDisabledPayload> {
    readonly name = "reactor-learning-disabled-accounts"
    readonly event: EventClass<AccountDisabledPayload> = LearningAccountDisabledMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the recompute command once per event id. */
    async handle(delivery: EventDelivery<AccountDisabledPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeLearningDisabledAccountCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
