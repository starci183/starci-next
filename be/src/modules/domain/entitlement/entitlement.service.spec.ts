import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import type { MockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CLOCK } from "@modules/platform/clock"
import { COMMERCE_ENTITY_MANAGER } from "@modules/platform/database"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { ENTITLEMENT_OPTIONS } from "./entitlement.decorators"
import { EntitlementErrorCode } from "./errors/entitlement.error"
import { EntitlementService } from "./entitlement.service"
import { EntitlementEntity } from "./persistence/entities/entitlement.entity"

const NOW = "2026-01-31T12:30:00.000Z"
const LEARNER_ID = "b8099f0e-58c7-4685-8292-f3a49ec994b1"

const entityOf = (premiumUntil: string): EntitlementEntity =>
    Object.assign(new EntitlementEntity(), {
        id: "ent-1",
        learnerId: LEARNER_ID,
        premiumUntil: new Date(premiumUntil),
        updatedAt: new Date(NOW),
    })

const buildWithBus = async (entityManager: MockEntityManager, devGrant = false) => {
    const bus = mock<MessageBus>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            EntitlementService,
            { provide: COMMERCE_ENTITY_MANAGER, useValue: entityManager },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: ENTITLEMENT_OPTIONS, useValue: { devGrant } },
            { provide: BUS, useValue: bus },
        ],
    }).compile()
    return { service: moduleRef.get(EntitlementService), bus }
}

const build = async (entityManager: MockEntityManager, devGrant = false): Promise<EntitlementService> =>
    (await buildWithBus(entityManager, devGrant)).service

describe("EntitlementService reads", () => {
    it("returns the stored end instant or null for a learner without an entitlement", async () => {
        const em = mockEntityManager({ findOne: [EntitlementEntity, entityOf("2026-02-28T12:30:00.000Z")] })
        const service = await build(em)

        await expect(service.premiumUntil({ learnerId: LEARNER_ID })).resolves.toBe("2026-02-28T12:30:00.000Z")
    })

    it("is true only while the stored end is later than the injected current time", async () => {
        const activeEm = mockEntityManager({ findOne: [EntitlementEntity, entityOf("2026-01-31T12:30:00.001Z")] })
        const expiredEm = mockEntityManager({ findOne: [EntitlementEntity, entityOf(NOW)] })

        await expect((await build(activeEm)).isPremium(LEARNER_ID)).resolves.toBe(true)
        await expect((await build(expiredEm)).isPremium(LEARNER_ID)).resolves.toBe(false)
    })

    it("allows free parts without Premium and requires Premium for locked parts", async () => {
        const em = mockEntityManager({ findOne: [EntitlementEntity, null] })
        const service = await build(em)

        await expect(service.mayReadEssentialPart(LEARNER_ID, "1-essential")).resolves.toBe(true)
        await expect(service.mayReadEssentialPart(LEARNER_ID, "2-source")).resolves.toBe(false)
    })
})

describe("EntitlementService grants and rebuilds", () => {
    it("grants a monthly term clamping month-end days in UTC", async () => {
        const em = mockEntityManager({
            findOne: [EntitlementEntity, null],
            upsert: [EntitlementEntity, { identifiers: [], generatedMaps: [] }],
        })
        fakeTransaction(em)
        const service = await build(em)

        const result = await service.grant({
            learnerId: LEARNER_ID,
            term: "monthly",
            confirmedAt: new Date(NOW),
        })

        expect(result.premiumUntil).toBe("2026-02-28T12:30:00.000Z")
    })

    it("refuses devGrant when disabled and grants when enabled", async () => {
        const em = mockEntityManager({
            findOne: [EntitlementEntity, null],
            upsert: [EntitlementEntity, { identifiers: [], generatedMaps: [] }],
        })
        fakeTransaction(em)
        const disabled = await build(em, false)
        const enabled = await build(em, true)

        expect(() => disabled.devGrant({ learnerId: LEARNER_ID, term: "monthly" })).toThrow(
            EntitlementErrorCode.DevGrantDisabled,
        )
        const granted = await enabled.devGrant({ learnerId: LEARNER_ID, term: "yearly" })
        expect(granted.premiumUntil).toBe("2027-01-31T12:30:00.000Z")
    })

    it("rebuilds to now when no standing grants remain", async () => {
        const em = mockEntityManager({
            findOne: [EntitlementEntity, null],
            delete: [EntitlementEntity, { affected: 1 }],
            upsert: [EntitlementEntity, { identifiers: [], generatedMaps: [] }],
        })
        const service = await build(em)

        const result = await service.rebuildWith(em, { learnerId: LEARNER_ID, revokedTerm: "monthly", grants: [] })

        expect(result.premiumUntil).toBe(NOW)
    })
})

describe("EntitlementService events", () => {
    it("gives two grants confirmed at the same instant events of their own", async () => {
        const em = mockEntityManager({
            findOne: [
                [EntitlementEntity, null],
                [EntitlementEntity, entityOf("2026-02-28T12:30:00.000Z")],
            ],
            upsert: [EntitlementEntity, { identifiers: [], generatedMaps: [] }],
        })
        const { service, bus } = await buildWithBus(em)
        const grant = { learnerId: LEARNER_ID, term: "monthly", confirmedAt: new Date(NOW) } as const

        await service.grantWith(em, grant)
        await service.grantWith(em, grant)

        expect(bus.publish.mock.calls.map(([, , dedupeKey]) => dedupeKey)).toEqual([
            `entitlement.granted:${LEARNER_ID}:2026-01-31T12:30:00.000Z`,
            `entitlement.granted:${LEARNER_ID}:2026-01-31T12:30:00.001Z`,
        ])
    })

    it("publishes the end that still stands when a refund removes one of two terms, dated after the change before it", async () => {
        const held = Object.assign(entityOf("2026-03-31T12:30:00.000Z"), {
            updatedAt: new Date("2026-01-31T12:30:00.005Z"),
        })
        const em = mockEntityManager({
            findOne: [
                [EntitlementEntity, held],
                [EntitlementEntity, null],
            ],
            delete: [EntitlementEntity, { affected: 1 }],
            upsert: [EntitlementEntity, { identifiers: [], generatedMaps: [] }],
        })
        const { service, bus } = await buildWithBus(em)

        await service.rebuildWith(em, {
            learnerId: LEARNER_ID,
            revokedTerm: "monthly",
            grants: [{ term: "monthly", confirmedAt: new Date("2026-01-20T00:00:00.000Z") }],
        })

        const [call] = bus.publish.mock.calls
        expect(call?.[0].payload).toEqual({
            learnerId: LEARNER_ID,
            entitlementId: LEARNER_ID,
            revokedAt: NOW,
            reason: null,
            endsAt: "2026-02-20T00:00:00.000Z",
            term: "monthly",
            changedAt: "2026-01-31T12:30:00.006Z",
        })
    })
})
