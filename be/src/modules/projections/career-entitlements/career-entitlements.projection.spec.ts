import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager, queueQueryBuilders, type MockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { CareerEntitlementsProjection } from "./career-entitlements.projection"
import { CareerEntitlementsProjectionEntity } from "./career-entitlements.projection-entity"

const NOW = new Date("2026-12-20T10:00:00.000Z")
const LEARNER = "11111111-1111-4111-8111-111111111111"
const EVENT_ID = "22222222-2222-4222-8222-222222222222"

const build = async (em: MockEntityManager) => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            CareerEntitlementsProjection,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return moduleRef.get(CareerEntitlementsProjection)
}

const windowUntil = (premiumUntil: Date): CareerEntitlementsProjectionEntity =>
    Object.assign(new CareerEntitlementsProjectionEntity(), {
        learnerId: LEARNER,
        premiumUntil,
        sourceEventId: EVENT_ID,
        sourceChangedAt: NOW,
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

const STARTS_AT = "2026-12-20T08:00:00.000Z"
const CHANGED_AT = "2026-12-20T09:00:00.000Z"

describe("CareerEntitlementsProjection recomputeGrant", () => {
    it("records the learner's Premium end, stamped with the clock and commerce's order", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeGrant({
            learnerId: LEARNER,
            endsAt: "2027-01-20T00:00:00.000Z",
            startsAt: STARTS_AT,
            changedAt: CHANGED_AT,
            sourceEventId: EVENT_ID,
        })

        expect(row()).toEqual({
            learnerId: LEARNER,
            premiumUntil: new Date("2027-01-20T00:00:00.000Z"),
            sourceEventId: EVENT_ID,
            sourceChangedAt: new Date(CHANGED_AT),
            updatedAt: NOW,
        })
    })

    it("overwrites the learner's row only with a later change", async () => {
        const { projection, onConflict } = await buildWrite()

        await projection.recomputeGrant({
            learnerId: LEARNER,
            endsAt: null,
            startsAt: STARTS_AT,
            changedAt: CHANGED_AT,
            sourceEventId: EVENT_ID,
        })

        expect(onConflict()).toEqual([
            ["premium_until", "source_event_id", "source_changed_at", "updated_at"],
            ["learner_id"],
            { overwriteCondition: { where: NEWER_CHANGE } },
        ])
    })

    it("stores a lifetime grant as the year 9999", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeGrant({
            learnerId: LEARNER,
            endsAt: null,
            startsAt: STARTS_AT,
            changedAt: CHANGED_AT,
            sourceEventId: EVENT_ID,
        })

        expect(row()).toEqual(expect.objectContaining({ premiumUntil: new Date("9999-12-31T23:59:59.000Z") }))
    })

    it("orders a grant without an order by its start", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeGrant({
            learnerId: LEARNER,
            endsAt: null,
            startsAt: STARTS_AT,
            sourceEventId: EVENT_ID,
        })

        expect(row()).toEqual(expect.objectContaining({ sourceChangedAt: new Date(STARTS_AT) }))
    })
})

describe("CareerEntitlementsProjection recomputeRevoke", () => {
    it("keeps the end that still stands after a partial refund", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeRevoke({
            learnerId: LEARNER,
            revokedAt: CHANGED_AT,
            endsAt: "2027-01-20T00:00:00.000Z",
            changedAt: CHANGED_AT,
            sourceEventId: EVENT_ID,
        })

        expect(row()).toEqual(expect.objectContaining({ premiumUntil: new Date("2027-01-20T00:00:00.000Z") }))
    })

    it("ends Premium at the revocation when the event names no standing end", async () => {
        const { projection, row } = await buildWrite()

        await projection.recomputeRevoke({ learnerId: LEARNER, revokedAt: CHANGED_AT, sourceEventId: EVENT_ID })

        expect(row()).toEqual(
            expect.objectContaining({ premiumUntil: new Date(CHANGED_AT), sourceChangedAt: new Date(CHANGED_AT) }),
        )
    })
})

describe("CareerEntitlementsProjection getHasActiveEntitlement", () => {
    it("is false for a learner with no projected window", async () => {
        const projection = await build(mockEntityManager({ findOne: [CareerEntitlementsProjectionEntity, null] }))

        await expect(projection.getHasActiveEntitlement(LEARNER)).resolves.toBe(false)
    })

    it("is true while the window ends after now", async () => {
        const em = mockEntityManager({
            findOne: [CareerEntitlementsProjectionEntity, windowUntil(new Date("2026-12-21T00:00:00.000Z"))],
        })
        const projection = await build(em)

        await expect(projection.getHasActiveEntitlement(LEARNER)).resolves.toBe(true)
        expect(em.findOne).toHaveBeenCalledWith(CareerEntitlementsProjectionEntity, { where: { learnerId: LEARNER } })
    })

    it("is false once the window ended, as after a revocation", async () => {
        const em = mockEntityManager({ findOne: [CareerEntitlementsProjectionEntity, windowUntil(NOW)] })
        const projection = await build(em)

        await expect(projection.getHasActiveEntitlement(LEARNER)).resolves.toBe(false)
    })
})
