import type { NotificationView } from "./notification.contracts"
import type { NotificationEntity } from "./persistence/entities/notification.entity"

/** Maps a stored entity to the view a screen reads: the params ordered by key, the instants as ISO text, read as a flag. */
export const toNotificationView = (row: NotificationEntity): NotificationView => ({
    id: row.id,
    kind: row.kind,
    params: Object.entries(row.params)
        .sort(([left], [right]) => (left < right ? -1 : 1))
        .map(([key, value]) => ({ key, value })),
    link: row.link,
    isRead: row.readAt !== null,
    createdAt: row.createdAt.toISOString(),
})
