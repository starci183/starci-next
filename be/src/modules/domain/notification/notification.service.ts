import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import type { NotificationKind, NotificationParams } from "./notification.contracts"
import { NotificationLogEvent } from "./notification.log-events"
import type { NotificationProducerPort } from "./notification.port"
import { preparedNotification } from "./notification-input.policy"
import { NotificationEntity } from "./persistence/entities/notification.entity"

@Injectable()
/** The only writer of new notifications: other parts reach it through the producer port. */
export class NotificationService implements NotificationProducerPort {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /**
     * Checks the kind, the params and the link, then stores one unread notification stamped by the clock. A refusal
     * (NOTIFICATION_KIND_UNKNOWN, NOTIFICATION_PARAMS_INVALID, NOTIFICATION_LINK_INVALID) or a failed write is logged and
     * swallowed: telling a learner never breaks the work of the part that asked, which calls this after its own commit.
     */
    async notify(learnerId: string, kind: NotificationKind, params: NotificationParams, link?: string): Promise<void> {
        try {
            const prepared = preparedNotification(kind, params, link)
            await this.entityManager.insert(NotificationEntity, {
                learnerId,
                kind,
                params: prepared.params,
                link: prepared.link,
                createdAt: this.clock.now(),
            })
        } catch (cause) {
            this.logger.error(NotificationLogEvent.NotifyFailed, cause, { learnerId, kind })
        }
    }

    /** Stores the notification of one bus event under the event's id; a repeated event leaves the stored one as it is. */
    async notifyOnce(
        eventId: string,
        learnerId: string,
        kind: NotificationKind,
        params: NotificationParams,
        link?: string,
    ): Promise<void> {
        let prepared: ReturnType<typeof preparedNotification>
        try {
            prepared = preparedNotification(kind, params, link)
        } catch (cause) {
            this.logger.error(NotificationLogEvent.NotifyFailed, cause, { learnerId, kind })
            return
        }
        await this.entityManager
            .createQueryBuilder(NotificationEntity, "notifications")
            .insert()
            .values({
                id: eventId,
                learnerId,
                kind,
                params: prepared.params,
                link: prepared.link,
                createdAt: this.clock.now(),
            })
            .orIgnore()
            .execute()
    }
}
