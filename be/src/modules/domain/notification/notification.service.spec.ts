import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { NotificationError, NotificationErrorCode } from "./errors/notification.error"
import { NotificationLogEvent } from "./notification.log-events"
import { NotificationService } from "./notification.service"
import { NotificationEntity } from "./persistence/entities/notification.entity"

const LEARNER = "20000000-0000-4000-8000-000000000001"
const NOW = new Date("2026-11-11T03:00:00.000Z")

const build = async () => {
    const em = mockEntityManager({ insert: [NotificationEntity, { identifiers: [] }] })
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            NotificationService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(NotificationService), em, logger }
}

describe("NotificationService", () => {
    describe("notify", () => {
        it("stores the kind, the params as text, the link and the clock instant for the learner", async () => {
            const { service, em, logger } = await build()

            await service.notify(LEARNER, "premium.activated", { plan: "monthly", days: 30 }, "/premium")

            expect(em.insert).toHaveBeenCalledWith(NotificationEntity, {
                learnerId: LEARNER,
                kind: "premium.activated",
                params: { plan: "monthly", days: "30" },
                link: "/premium",
                createdAt: NOW,
            })
            expect(logger.error).not.toHaveBeenCalled()
        })

        it("stores a null link when none is given", async () => {
            const { service, em } = await build()

            await service.notify(LEARNER, "review.due", { count: 3 })

            expect(em.insert).toHaveBeenCalledWith(NotificationEntity, {
                learnerId: LEARNER,
                kind: "review.due",
                params: { count: "3" },
                link: null,
                createdAt: NOW,
            })
        })

        it("stores nothing and logs the refusal when the link is not an in-app path, without rejecting", async () => {
            const { service, em, logger } = await build()

            await expect(service.notify(LEARNER, "review.due", {}, "//evil.test")).resolves.toBeUndefined()

            expect(em.insert).not.toHaveBeenCalled()
            expect(logger.error).toHaveBeenCalledWith(
                NotificationLogEvent.NotifyFailed,
                new NotificationError({ code: NotificationErrorCode.LinkInvalid }),
                { learnerId: LEARNER, kind: "review.due" },
            )
        })

        it("logs the failure and does not reject when the write fails", async () => {
            const { service, em, logger } = await build()
            const failure = new Error("connection lost")
            em.insert.mockRejectedValue(failure)

            await expect(service.notify(LEARNER, "experience.verified", { item: "x" })).resolves.toBeUndefined()

            expect(logger.error).toHaveBeenCalledWith(NotificationLogEvent.NotifyFailed, failure, {
                learnerId: LEARNER,
                kind: "experience.verified",
            })
        })
    })
})

describe("NotificationService notifyOnce", () => {
    const EVENT_ID = "22222222-2222-4222-8222-222222222222"

    it("stores the notification under the event's id and ignores a repeat", async () => {
        const { service, em, logger } = await build()
        const [write] = queueQueryBuilders(em, [{ execute: { affected: 1 } }])

        await service.notifyOnce(EVENT_ID, LEARNER, "premium.revoked", { plan: "monthly" }, "/premium")

        expect(write?.callsOf("values")[0]?.[0]).toEqual({
            id: EVENT_ID,
            learnerId: LEARNER,
            kind: "premium.revoked",
            params: { plan: "monthly" },
            link: "/premium",
            createdAt: NOW,
        })
        expect(write?.callsOf("orIgnore")).toHaveLength(1)
        expect(logger.error).not.toHaveBeenCalled()
    })

    it("logs a refusal and does not reject", async () => {
        const { service, logger } = await build()

        await expect(
            service.notifyOnce(EVENT_ID, LEARNER, "premium.revoked", {}, "//evil.test"),
        ).resolves.toBeUndefined()

        expect(logger.error).toHaveBeenCalledTimes(1)
    })

    it("rejects when the write fails, so the bus delivers the event again", async () => {
        const { service, em } = await build()
        queueQueryBuilders(em, [
            {
                execute: () => {
                    throw new NotificationError({ code: NotificationErrorCode.CursorInvalid })
                },
            },
        ])

        await expect(service.notifyOnce(EVENT_ID, LEARNER, "premium.revoked", {}, "/premium")).rejects.toBeInstanceOf(
            NotificationError,
        )
    })
})
