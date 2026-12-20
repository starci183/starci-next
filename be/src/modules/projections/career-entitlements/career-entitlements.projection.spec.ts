import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager, type MockEntityManager } from "@starci/jest-preset"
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
        updatedAt: NOW,
    })

describe("CareerEntitlementsProjection recomputeWindow", () => {
    it("upserts the learner's Premium end keyed by learner, stamped with the clock", async () => {
        const em = mockEntityManager({ upsert: [CareerEntitlementsProjectionEntity, {}] })
        const projection = await build(em)

        await projection.recomputeWindow({ learnerId: LEARNER, until: "2027-01-20T00:00:00.000Z", sourceEventId: EVENT_ID })

        expect(em.upsert).toHaveBeenCalledWith(
            CareerEntitlementsProjectionEntity,
            {
                learnerId: LEARNER,
                premiumUntil: new Date("2027-01-20T00:00:00.000Z"),
                sourceEventId: EVENT_ID,
                updatedAt: NOW,
            },
            ["learnerId"],
        )
    })

    it("stores a lifetime grant as the year 9999", async () => {
        const em = mockEntityManager({ upsert: [CareerEntitlementsProjectionEntity, {}] })
        const projection = await build(em)

        await projection.recomputeWindow({ learnerId: LEARNER, until: null, sourceEventId: EVENT_ID })

        expect(em.upsert).toHaveBeenCalledWith(
            CareerEntitlementsProjectionEntity,
            expect.objectContaining({ premiumUntil: new Date("9999-12-31T23:59:59.000Z") }),
            ["learnerId"],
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
