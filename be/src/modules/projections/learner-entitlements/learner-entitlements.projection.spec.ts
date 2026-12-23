import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager, queueQueryBuilders, type MockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LearnerEntitlementsProjection } from "./learner-entitlements.projection"
import { LearnerEntitlementsProjectionEntity } from "./learner-entitlements.projection-entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const LEARNER_ID = "11111111-1111-4111-8111-111111111111"
const EVENT_ID = "22222222-2222-4222-8222-222222222222"

const build = async (em: MockEntityManager) => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            LearnerEntitlementsProjection,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return moduleRef.get(LearnerEntitlementsProjection)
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

/** The projection over one queued insert, and what that insert was given. */
const buildWrite = async () => {
    const em = mockEntityManager()
    const [write] = queueQueryBuilders(em, [{ execute: { affected: 1 } }])
    return {
        projection: await build(em),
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

describe("LearnerEntitlementsProjection getHasActiveEntitlement", () => {
    it("is false when the learner has no row", async () => {
        const projection = await build(mockEntityManager({ findOne: [LearnerEntitlementsProjectionEntity, null] }))

        await expect(projection.getHasActiveEntitlement(LEARNER_ID)).resolves.toBe(false)
    })

    it("is true while premium ends after the clock's now", async () => {
        const em = mockEntityManager({
            findOne: [LearnerEntitlementsProjectionEntity, row(new Date("2026-12-01T00:00:00.000Z"))],
        })
        const projection = await build(em)

        await expect(projection.getHasActiveEntitlement(LEARNER_ID)).resolves.toBe(true)
        expect(em.findOne).toHaveBeenCalledWith(LearnerEntitlementsProjectionEntity, {
            where: { learnerId: LEARNER_ID },
        })
    })

    it("is false at the exact end instant", async () => {
        const projection = await build(mockEntityManager({ findOne: [LearnerEntitlementsProjectionEntity, row(NOW)] }))

        await expect(projection.getHasActiveEntitlement(LEARNER_ID)).resolves.toBe(false)
    })

    it("checks against the instant the caller names", async () => {
        const projection = await build(
            mockEntityManager({
                findOne: [LearnerEntitlementsProjectionEntity, row(new Date("2026-12-01T00:00:00.000Z"))],
            }),
        )

        await expect(
            projection.getHasActiveEntitlement(LEARNER_ID, new Date("2026-12-02T00:00:00.000Z")),
        ).resolves.toBe(false)
    })
})
