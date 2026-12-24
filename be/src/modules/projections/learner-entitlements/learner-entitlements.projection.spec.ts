import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager, queueQueryBuilders, type MockEntityManager } from "@starci/jest-preset"
import { NOTIFICATION_PRODUCER, type NotificationProducerPort } from "@modules/domain/notification"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LearnerEntitlementsProjection } from "./learner-entitlements.projection"
import { LearnerEntitlementsProjectionEntity } from "./learner-entitlements.projection-entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const LEARNER_ID = "11111111-1111-4111-8111-111111111111"
const EVENT_ID = "22222222-2222-4222-8222-222222222222"

const build = async (em: MockEntityManager) => {
    const notifications = mock<NotificationProducerPort>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            LearnerEntitlementsProjection,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: NOTIFICATION_PRODUCER, useValue: notifications },
        ],
    }).compile()
    return { projection: moduleRef.get(LearnerEntitlementsProjection), notifications }
}

const row = (premiumUntil: Date): LearnerEntitlementsProjectionEntity =>
    Object.assign(new LearnerEntitlementsProjectionEntity(), {
        id: "33333333-3333-4333-8333-333333333333",
        learnerId: LEARNER_ID,
        premiumUntil,
        sourceEventId: null,
        sourceChangedAt: null,
        updatedAt: NOW,
    })

/** The condition of the upsert: a row that holds a later change of commerce stays as it is. */
const NEWER_CHANGE = '"held"."source_changed_at" IS NULL OR "held"."source_changed_at" < EXCLUDED."source_changed_at"'

/** The projection over one queued insert, what that insert was given and the row that stands after it. */
const buildWrite = async (standing: LearnerEntitlementsProjectionEntity | null = null) => {
    const em = mockEntityManager({ findOne: [LearnerEntitlementsProjectionEntity, standing] })
    const [write] = queueQueryBuilders(em, [{ execute: { affected: 1 } }])
    const { projection, notifications } = await build(em)
    return {
        projection,
        notifications,
        row: () => write?.callsOf("values")[0]?.[0],
        onConflict: () => write?.callsOf("orUpdate")[0],
    }
}

describe("LearnerEntitlementsProjection recomputeGrant", () => {
    it("records the grant end time of the learner, stamped with the clock and commerce's order", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeGrant({
            learnerId: LEARNER_ID,
            endsAt: "2027-01-01T00:00:00.000Z",
            startsAt: "2026-11-01T00:00:00.000Z",
            changedAt: "2026-11-01T00:00:00.007Z",
            sourceEventId: EVENT_ID,
        })

        expect(row()).toEqual({
            learnerId: LEARNER_ID,
            premiumUntil: new Date("2027-01-01T00:00:00.000Z"),
            sourceEventId: EVENT_ID,
            sourceChangedAt: new Date("2026-11-01T00:00:00.007Z"),
            updatedAt: NOW,
        })
    })

    it("overwrites the learner's row only with a later change", async () => {
        const { projection, onConflict } = await buildWrite()

        await projection.recomputeGrant({ learnerId: LEARNER_ID, endsAt: null, startsAt: "2026-11-01T00:00:00.000Z" })

        expect(onConflict()).toEqual([
            ["premium_until", "source_event_id", "source_changed_at", "updated_at"],
            ["learner_id"],
            { overwriteCondition: { where: NEWER_CHANGE } },
        ])
    })

    it("stores a lifetime grant as the year 9999 and no source event as null, ordered by its start when it carries no order", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeGrant({ learnerId: LEARNER_ID, endsAt: null, startsAt: "2026-11-01T00:00:00.000Z" })

        expect(row()).toEqual(
            expect.objectContaining({
                premiumUntil: new Date("9999-12-31T23:59:59.000Z"),
                sourceEventId: null,
                sourceChangedAt: new Date("2026-11-01T00:00:00.000Z"),
            }),
        )
    })
})

describe("LearnerEntitlementsProjection recomputeRevoke", () => {
    it("ends premium at the revocation time when the event names no standing end", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeRevoke({ learnerId: LEARNER_ID, revokedAt: "2026-11-01T00:00:00.000Z" })

        expect(row()).toEqual({
            learnerId: LEARNER_ID,
            premiumUntil: new Date("2026-11-01T00:00:00.000Z"),
            sourceEventId: null,
            sourceChangedAt: new Date("2026-11-01T00:00:00.000Z"),
            updatedAt: NOW,
        })
    })

    it("keeps the end that still stands after a partial refund", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeRevoke({
            learnerId: LEARNER_ID,
            revokedAt: "2026-11-01T00:00:00.000Z",
            endsAt: "2026-12-01T00:00:00.000Z",
        })

        expect(row()).toEqual(expect.objectContaining({ premiumUntil: new Date("2026-12-01T00:00:00.000Z") }))
    })

    it("keeps the source event id of the revocation", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeRevoke({
            learnerId: LEARNER_ID,
            revokedAt: "2026-11-01T00:00:00.000Z",
            sourceEventId: EVENT_ID,
        })

        expect(row()).toEqual(expect.objectContaining({ sourceEventId: EVENT_ID }))
    })
})

describe("LearnerEntitlementsProjection notices", () => {
    const GRANT = {
        learnerId: LEARNER_ID,
        term: "monthly",
        endsAt: "2027-01-01T00:00:00.000Z",
        startsAt: "2026-11-01T00:00:00.000Z",
        sourceEventId: EVENT_ID,
    }
    const REFUND = {
        learnerId: LEARNER_ID,
        term: "monthly",
        revokedAt: "2026-11-01T00:00:00.000Z",
        sourceEventId: EVENT_ID,
    }
    const heldBy = (sourceEventId: string) =>
        Object.assign(row(new Date("2027-01-01T00:00:00.000Z")), { sourceEventId })

    it("tells the learner of a grant the row now holds", async () => {
        const { projection, notifications } = await buildWrite(heldBy(EVENT_ID))

        await projection.recomputeGrant(GRANT)

        expect(notifications.notifyOnce).toHaveBeenCalledWith(
            EVENT_ID,
            LEARNER_ID,
            "premium.activated",
            { plan: "monthly", until: "2027-01-01T00:00:00.000Z" },
            "/premium",
        )
    })

    it("tells nothing of a grant that a later change overtook", async () => {
        const { projection, notifications } = await buildWrite(heldBy("44444444-4444-4444-8444-444444444444"))

        await projection.recomputeGrant(GRANT)

        expect(notifications.notifyOnce).not.toHaveBeenCalled()
    })

    it("tells the learner of a refund, also when a later change stands", async () => {
        const { projection, notifications } = await buildWrite(heldBy("44444444-4444-4444-8444-444444444444"))

        await projection.recomputeRevoke(REFUND)

        expect(notifications.notifyOnce).toHaveBeenCalledWith(
            EVENT_ID,
            LEARNER_ID,
            "premium.revoked",
            { plan: "monthly", until: "2026-11-01T00:00:00.000Z" },
            "/premium",
        )
    })

    it("tells nothing of a change that came with no event, and leaves out a plan the event does not name", async () => {
        const silent = await buildWrite()
        await silent.projection.recomputeRevoke({ ...REFUND, sourceEventId: null })
        expect(silent.notifications.notifyOnce).not.toHaveBeenCalled()

        const unnamed = await buildWrite()
        await unnamed.projection.recomputeRevoke({ ...REFUND, term: null })
        expect(unnamed.notifications.notifyOnce.mock.calls[0]?.[3]).toEqual({ until: "2026-11-01T00:00:00.000Z" })
    })
})

describe("LearnerEntitlementsProjection getHasActiveEntitlement", () => {
    it("is false when the learner has no row", async () => {
        const { projection } = await build(mockEntityManager({ findOne: [LearnerEntitlementsProjectionEntity, null] }))

        await expect(projection.getHasActiveEntitlement(LEARNER_ID)).resolves.toBe(false)
    })

    it("is true while premium ends after the clock's now", async () => {
        const em = mockEntityManager({
            findOne: [LearnerEntitlementsProjectionEntity, row(new Date("2026-12-01T00:00:00.000Z"))],
        })
        const { projection } = await build(em)

        await expect(projection.getHasActiveEntitlement(LEARNER_ID)).resolves.toBe(true)
        expect(em.findOne).toHaveBeenCalledWith(LearnerEntitlementsProjectionEntity, {
            where: { learnerId: LEARNER_ID },
        })
    })

    it("is false at the exact end instant", async () => {
        const { projection } = await build(mockEntityManager({ findOne: [LearnerEntitlementsProjectionEntity, row(NOW)] }))

        await expect(projection.getHasActiveEntitlement(LEARNER_ID)).resolves.toBe(false)
    })

    it("checks against the instant the caller names", async () => {
        const { projection } = await build(
            mockEntityManager({
                findOne: [LearnerEntitlementsProjectionEntity, row(new Date("2026-12-01T00:00:00.000Z"))],
            }),
        )

        await expect(
            projection.getHasActiveEntitlement(LEARNER_ID, new Date("2026-12-02T00:00:00.000Z")),
        ).resolves.toBe(false)
    })
})
