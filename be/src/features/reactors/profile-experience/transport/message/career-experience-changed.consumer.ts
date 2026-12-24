import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { ExperienceChangedPayload } from "@modules/events/career"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeProfileExperienceCommand } from "../../application/recompute-profile-experience.command"
import { ExperienceChangedMessage } from "../../application/recompute-profile-experience.contracts"

@Injectable()
/** Consumes `career.experience-changed` in identity-worker and dispatches `RecomputeProfileExperienceCommand`. */
export class ProfileExperienceChangedConsumer implements EventConsumer<ExperienceChangedPayload> {
    readonly name = "reactor-profile-experience-changed"
    readonly event: EventClass<ExperienceChangedPayload> = ExperienceChangedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the recompute command once per event id. */
    async handle(delivery: EventDelivery<ExperienceChangedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeProfileExperienceCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
