import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { CareerNotificationRequestedEvent } from "@modules/events/career"
import { InjectBus, type MessageBus } from "@modules/integrations/bus"
import { InjectEntityManagerOf } from "@modules/platform/database"
import type {
    ExperienceNotificationKind,
    ExperienceNotificationParams,
    ExperienceNotifier,
} from "./experience-notifier.port"

@Injectable()
/** Publishes experience review notifications onto the application bus so `learning-worker` delivers them. */
export class BusNotifierClient implements ExperienceNotifier {
    constructor(
        @InjectBus() private readonly bus: MessageBus,
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
    ) {}

    /** Publishes one notification request onto the outbox-backed application bus inside a career transaction. */
    async notify(
        learnerId: string,
        kind: ExperienceNotificationKind,
        params: ExperienceNotificationParams,
        link: string,
    ): Promise<void> {
        const dedupeKey = `career.notify:${learnerId}:${kind}:${link}`
        const event = CareerNotificationRequestedEvent.create({ learnerId, kind, params, link }, dedupeKey)
        await this.entityManager.transaction((tx) => this.bus.publish(event, tx, dedupeKey))
    }
}
