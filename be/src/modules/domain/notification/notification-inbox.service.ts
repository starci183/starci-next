import { Injectable } from "@nestjs/common"
import { In, IsNull, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import type { NotificationMark, NotificationPage, NotificationPageRequest } from "./notification.contracts"
import { decodedCursor, encodedCursor } from "./notification-cursor.policy"
import { markTarget, pageLimit } from "./notification-input.policy"
import { toNotificationView } from "./notification-view.mapper"
import { NotificationEntity } from "./persistence/entities/notification.entity"

@Injectable()
/** What a learner reads and marks of their own notifications: every statement is scoped to the learner the session names. */
export class NotificationInboxService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /**
     * One page of the learner's notifications, newest first, with the unread count across all pages. The cursor is the one
     * the page before answered; a foreign one is NOTIFICATION_CURSOR_INVALID. The limit defaults to 20 and is at most 50.
     */
    async page(learnerId: string, request: NotificationPageRequest): Promise<NotificationPage> {
        const cursor = request.after === null || request.after === undefined ? null : decodedCursor(request.after)
        const limit = pageLimit(request.limit)
        const query = this.entityManager
            .createQueryBuilder(NotificationEntity, "notification")
            .where("notification.learnerId = :learnerId", { learnerId })
        if (cursor !== null) {
            query.andWhere("(notification.createdAt, notification.id) < (:createdAt, :id)", {
                createdAt: new Date(cursor.createdAt),
                id: cursor.id,
            })
        }
        const rows = await query
            .orderBy("notification.createdAt", "DESC")
            .addOrderBy("notification.id", "DESC")
            .take(limit + 1)
            .getMany()
        const kept = rows.slice(0, limit)
        const last = kept.at(-1)
        const unreadCount = await this.entityManager.count(NotificationEntity, {
            where: { learnerId, readAt: IsNull() },
        })
        return {
            items: kept.map((row) => toNotificationView(row)),
            unreadCount,
            next:
                last !== undefined && rows.length > limit
                    ? encodedCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
                    : null,
        }
    }

    /**
     * Marks the learner's unread notifications read and answers how many changed: the ids named, or every one when
     * `all` is true. Exactly one of the two is allowed (NOTIFICATION_MARK_INVALID); an id of another learner, an unknown
     * id or an already read one matches nothing, so a repeat answers 0.
     */
    async markRead(learnerId: string, mark: NotificationMark): Promise<number> {
        const ids = markTarget(mark)
        const now = this.clock.now()
        const result =
            ids === null
                ? await this.entityManager.update(NotificationEntity, { learnerId, readAt: IsNull() }, { readAt: now })
                : await this.entityManager.update(
                      NotificationEntity,
                      { learnerId, id: In([...ids]), readAt: IsNull() },
                      { readAt: now },
                  )
        return result.affected ?? 0
    }
}
