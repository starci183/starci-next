import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { NotificationErrorCode } from "./errors/notification.error"
import { NotificationInboxService } from "./notification-inbox.service"
import { encodedCursor } from "./notification-cursor.policy"
import { NotificationEntity } from "./persistence/entities/notification.entity"

const LEARNER = "20000000-0000-4000-8000-000000000001"
const NOW = new Date("2026-11-11T03:00:00.000Z")
const FIRST = "30000000-0000-4000-8000-000000000001"
const SECOND = "30000000-0000-4000-8000-000000000002"
const THIRD = "30000000-0000-4000-8000-000000000003"

const entityOf = (id: string, at: string, readAt: Date | null = null): NotificationEntity =>
    Object.assign(new NotificationEntity(), {
        id,
        learnerId: LEARNER,
        kind: "premium.activated",
        params: { until: "2026-12-11T03:00:00.000Z", plan: "monthly" },
        link: "/premium",
        createdAt: new Date(at),
        readAt,
    })

const viewOf = (id: string, createdAt: string, isRead: boolean) => ({
    id,
    kind: "premium.activated",
    params: [
        { key: "plan", value: "monthly" },
        { key: "until", value: "2026-12-11T03:00:00.000Z" },
    ],
    link: "/premium",
    isRead,
    createdAt,
})

const build = async (page: ReadonlyArray<NotificationEntity> = [], unread = 0, affected = 2) => {
    const em = mockEntityManager({
        count: [NotificationEntity, unread],
        update: [NotificationEntity, { affected }],
    })
    const [qb, qb2] = queueQueryBuilders(em, [{ getMany: page }, { getMany: [] }])
    const moduleRef = await Test.createTestingModule({
        providers: [
            NotificationInboxService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(NotificationInboxService), em, qb, qb2 }
}

describe("NotificationInboxService page", () => {
    it("answers the first page with the default limit, the unread count and no next cursor on the last page", async () => {
        const { service, qb } = await build(
            [entityOf(SECOND, "2026-11-10T00:00:00.000Z"), entityOf(FIRST, "2026-11-09T00:00:00.000Z", NOW)],
            1,
        )

        const page = await service.page(LEARNER, {})

        expect(qb?.callsOf("take")).toEqual([[21]])
        expect(page).toEqual({
            items: [viewOf(SECOND, "2026-11-10T00:00:00.000Z", false), viewOf(FIRST, "2026-11-09T00:00:00.000Z", true)],
            unreadCount: 1,
            next: null,
        })
    })

    it("keeps the limit rows, hands out the cursor of the last one and reads the next page after it", async () => {
        const rows = [
            entityOf(THIRD, "2026-11-10T00:00:00.000Z"),
            entityOf(SECOND, "2026-11-09T00:00:00.000Z"),
            entityOf(FIRST, "2026-11-08T00:00:00.000Z"),
        ]
        const { service, qb2 } = await build(rows)

        const page = await service.page(LEARNER, { limit: 2 })
        const next = page.next ?? ""
        await service.page(LEARNER, { after: next, limit: 2 })

        expect(page.items.map((item) => item.id)).toEqual([THIRD, SECOND])
        expect(next).toBe(encodedCursor({ createdAt: "2026-11-09T00:00:00.000Z", id: SECOND }))
        expect(qb2?.callsOf("take")).toEqual([[3]])
    })
})

describe("NotificationInboxService page limits and cursors", () => {
    it("clamps the limit to the maximum", async () => {
        const { service, qb } = await build()

        await service.page(LEARNER, { limit: 500 })

        expect(qb?.callsOf("take")).toEqual([[51]])
    })

    it("reads a null cursor as the first page", async () => {
        const { service, qb } = await build()

        await service.page(LEARNER, { after: null, limit: null })

        expect(qb?.callsOf("take")).toEqual([[21]])
    })

    it("refuses a cursor it did not hand out and reads nothing", async () => {
        const { service, em } = await build()

        await expect(service.page(LEARNER, { after: "not-a-cursor" })).rejects.toMatchObject({
            code: NotificationErrorCode.CursorInvalid,
        })

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
    })
})

describe("NotificationInboxService markRead", () => {
    it("marks the named ids of the learner read at the clock instant and answers how many changed", async () => {
        const { service, em } = await build([], 0, 2)

        await expect(service.markRead(LEARNER, { ids: [FIRST, SECOND] })).resolves.toBe(2)

        expect(em.update).toHaveBeenCalled()
    })

    it("marks every unread notification of the learner when all is true", async () => {
        const { service, em } = await build([], 0, 5)

        await expect(service.markRead(LEARNER, { all: true })).resolves.toBe(5)

        expect(em.update).toHaveBeenCalled()
    })

    it.each([
        ["neither ids nor all", {}],
        ["an empty list of ids", { ids: [] }],
        ["all false without ids", { all: false }],
        ["both ids and all", { ids: [FIRST], all: true }],
        ["an id that is not a uuid", { ids: ["not-a-uuid"] }],
    ])("refuses %s and writes nothing", async (_case, mark) => {
        const { service, em } = await build()

        await expect(service.markRead(LEARNER, mark)).rejects.toMatchObject({
            code: NotificationErrorCode.MarkInvalid,
        })

        expect(em.update).not.toHaveBeenCalled()
    })
})
