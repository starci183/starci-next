import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { CareerNotificationRequestedEvent } from "@modules/events/career"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import type { ExperienceNotificationKind, ExperienceNotificationParams } from "./experience-notifier.port"

/** Payload for publishing a career notification onto the application bus. */
export interface PublishCareerNotificationParams {
    /** Id of the learner the notification is sent to. */
    readonly learnerId: string
    /** Which career notification to publish, such as an experience verified or returned. */
    readonly kind: ExperienceNotificationKind
    /** Values that fill the notification template, keyed by placeholder name. */
    readonly params: ExperienceNotificationParams
    /** Destination the learner is sent to; together with the learner and kind it forms the dedupe key. */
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
