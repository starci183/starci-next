import { Test } from "@nestjs/testing"
import { LessThan } from "typeorm"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { RelayErrorCode } from "./errors/relay.error"
import { RelayDeviceEntity } from "./persistence/entities/relay-device.entity"
import { RELAY_OPTIONS } from "./relay.decorators"
import { RELAY_ENTITLEMENT, type RelayEntitlementPort } from "./relay-entitlement.port"
import { RelayDeviceService } from "./relay-device.service"
import { relayDigest, relaySecret } from "./relay-pairing.policy"

const NOW = new Date("2026-11-17T00:00:00.000Z")
const OPTIONS = {
    verifyUrl: "https://starci.org/pair",
    pairingTtlSeconds: 600,
    freeDeviceLimit: 1,
    premiumDeviceLimit: 5,
    manifestSigningKey: null,
}

describe("RelayDeviceService", () => {
    it("starts pairing and previews a live pending pairing", async () => {
        const pending = Object.assign(new RelayDeviceEntity(), {
            deviceId: "dev-1",
            name: "Laptop",
            platform: "linux",
            status: "pending",
            expiresAt: new Date("2026-11-17T00:10:00.000Z"),
        })
        const em = mockEntityManager({
            delete: [RelayDeviceEntity, { affected: 0, raw: [] }],
            insert: [RelayDeviceEntity, { identifiers: [{ deviceId: "dev-1" }], generatedMaps: [], raw: [] }],
            findOne: [RelayDeviceEntity, pending],
        })
        const entitlement = mock<RelayEntitlementPort>({ getHasActiveEntitlement: jest.fn().mockResolvedValue(false) })
        const clock = new FakeClock(NOW.toISOString())

        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayDeviceService,
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: clock },
                { provide: RELAY_ENTITLEMENT, useValue: entitlement },
                { provide: RELAY_OPTIONS, useValue: OPTIONS },
            ],
        }).compile()
        const service = moduleRef.get(RelayDeviceService)

        const started = await service.start({ deviceName: "Laptop", platform: "linux" })
        expect(started.verifyUrl).toBe("https://starci.org/pair")
        expect(started.expiresAt).toBe("2026-11-17T00:10:00.000Z")
        expect(em.delete).toHaveBeenCalledWith(RelayDeviceEntity, { status: "pending", expiresAt: LessThan(NOW) })
        expect(em.insert).toHaveBeenCalledWith(
            RelayDeviceEntity,
            expect.objectContaining({
                deviceCodeDigest: relayDigest(started.deviceCode),
                userCode: started.userCode,
                status: "pending",
            }),
        )

        const preview = await service.preview("ABCD-EFGH")
        expect(preview).toEqual({ name: "Laptop", platform: "linux", expiresAt: "2026-11-17T00:10:00.000Z" })
    })

    it("authenticates an active token and refuses an unknown device on revoke", async () => {
        const token = relaySecret()
        const active = Object.assign(new RelayDeviceEntity(), {
            deviceId: "dev-1",
            learnerId: "learner-1",
            status: "active",
        })
        const em = mockEntityManager({ findOne: [RelayDeviceEntity, active] })
        em.update.mockResolvedValueOnce({ affected: 1, raw: [], generatedMaps: [] })
        em.update.mockResolvedValueOnce({ affected: 0, raw: [], generatedMaps: [] })
        const entitlement = mock<RelayEntitlementPort>()
        const clock = new FakeClock(NOW.toISOString())

        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayDeviceService,
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: clock },
                { provide: RELAY_ENTITLEMENT, useValue: entitlement },
                { provide: RELAY_OPTIONS, useValue: OPTIONS },
            ],
        }).compile()
        const service = moduleRef.get(RelayDeviceService)

        expect(await service.authenticate(token)).toEqual({ learnerId: "learner-1", deviceId: "dev-1" })
        await expect(service.revoke("learner-1", "missing")).rejects.toMatchObject({
            code: RelayErrorCode.DeviceNotFound,
        })
    })
})

describe("RelayDeviceService allowance", () => {
    it.each([
        ["the free limit without Premium", false, 1],
        ["the Premium limit with Premium", true, 5],
    ])("answers %s, and what Premium holds", async (_name, hasPremium, deviceLimit) => {
        const entitlement = mock<RelayEntitlementPort>()
        entitlement.getHasActiveEntitlement.mockResolvedValue(hasPremium)
        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayDeviceService,
                { provide: CAREER_ENTITY_MANAGER, useValue: mockEntityManager({}) },
                { provide: CLOCK, useValue: new FakeClock(NOW.toISOString()) },
                { provide: RELAY_ENTITLEMENT, useValue: entitlement },
                { provide: RELAY_OPTIONS, useValue: OPTIONS },
            ],
        }).compile()

        await expect(moduleRef.get(RelayDeviceService).allowance("learner-1")).resolves.toEqual({
            deviceLimit,
            premiumDeviceLimit: 5,
        })
        expect(entitlement.getHasActiveEntitlement).toHaveBeenCalledWith("learner-1")
    })
})

describe("RelayDeviceService token exchange", () => {
    it("exchanges a confirmed device code for a token once", async () => {
        const confirmed = Object.assign(new RelayDeviceEntity(), {
            deviceId: "dev-1",
            status: "confirmed",
            expiresAt: new Date("2026-11-17T00:10:00.000Z"),
        })
        const em = mockEntityManager({ update: [RelayDeviceEntity, { affected: 1, raw: [], generatedMaps: [] }] })
        const transaction = fakeTransaction(em)
        queueQueryBuilders(em, [{ getOne: confirmed }])
        const entitlement = mock<RelayEntitlementPort>()
        const clock = new FakeClock(NOW.toISOString())

        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayDeviceService,
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: clock },
                { provide: RELAY_ENTITLEMENT, useValue: entitlement },
                { provide: RELAY_OPTIONS, useValue: OPTIONS },
            ],
        }).compile()
        const service = moduleRef.get(RelayDeviceService)

        const issued = await service.token("device-code")
        expect(issued.deviceToken.length).toBeGreaterThan(10)
        expect(em.update).toHaveBeenCalledWith(
            RelayDeviceEntity,
            { deviceId: "dev-1", status: "confirmed" },
            { status: "active", tokenDigest: relayDigest(issued.deviceToken) },
        )
        expect(transaction.commits).toBe(1)
    })
})
