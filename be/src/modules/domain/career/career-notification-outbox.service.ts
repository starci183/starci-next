import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { CareerNotificationRequestedEvent } from "@modules/events/career"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import type { ExperienceNotificationKind, ExperienceNotificationParams } from "./experience-notifier.port"

/** Payload for publishing a career notification onto the application bus. */
export interface PublishCareerNotificationParams {
    readonly learnerId: string
    readonly kind: ExperienceNotificationKind
    readonly params: ExperienceNotificationParams
    readonly link: string
}

@Injectable()
/** Publishes career notification events inside a career database transaction. */
export class CareerNotificationOutboxService {
    constructor(
        @InjectEventBus() private readonly bus: MessageBus,
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
    ) {}

    /** Writes the notification event to the outbox in a single transaction. */
    async publish(input: PublishCareerNotificationParams): Promise<void> {
        const dedupeKey = `career.notify:${input.learnerId}:${input.kind}:${input.link}`
        const event = CareerNotificationRequestedEvent.create(
            { learnerId: input.learnerId, kind: input.kind, params: input.params, link: input.link },
            dedupeKey,
        )
        await this.entityManager.transaction((tx) => this.bus.publish(event, tx, dedupeKey))
    }
}
