import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { RelayErrorCode } from "./errors/relay.error"
import { RelayDeviceEntity } from "./persistence/entities/relay-device.entity"
import { RELAY_OPTIONS } from "./relay.decorators"
import { RELAY_ENTITLEMENT, type RelayEntitlementPort } from "./relay-entitlement.port"
import { RelayDeviceService } from "./relay-device.service"
import { relaySecret } from "./relay-pairing.policy"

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
        const em = mockEntityManager({ findOne: [RelayDeviceEntity, pending] })
        const entitlement = mock<RelayEntitlementPort>({ isPremium: jest.fn().mockResolvedValue(false) })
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

describe("RelayDeviceService token exchange", () => {
    it("exchanges a confirmed device code for a token once", async () => {
        const confirmed = Object.assign(new RelayDeviceEntity(), {
            deviceId: "dev-1",
            status: "confirmed",
            expiresAt: new Date("2026-11-17T00:10:00.000Z"),
        })
        const em = mockEntityManager()
        fakeTransaction(em)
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
    })
})
