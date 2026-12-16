import { FakeClock, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonEntitlementService } from "./lesson-entitlement.service"
import { LessonEntitlementEntity } from "./persistence/entities/lesson-entitlement.entity"

const LEARNER = "10000000-0000-4000-8000-000000000051"
const NOW = "2026-11-10T10:00:00.000Z"

const build = async (row: LessonEntitlementEntity | null) => {
    const em = mockEntityManager({ findOne: [LessonEntitlementEntity, row] })
    const moduleRef = await Test.createTestingModule({
        providers: [
            LessonEntitlementService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return moduleRef.get(LessonEntitlementService)
}

describe("LessonEntitlementService", () => {
    it("returns true when premiumUntil is after now", async () => {
        const row = Object.assign(new LessonEntitlementEntity(), {
            learnerId: LEARNER,
            premiumUntil: new Date("2026-12-01T00:00:00.000Z"),
        })
        const service = await build(row)

        await expect(service.hasActiveEntitlement(LEARNER)).resolves.toBe(true)
    })

    it("returns false when missing or expired", async () => {
        const missing = await build(null)
        await expect(missing.hasActiveEntitlement(LEARNER)).resolves.toBe(false)

        const expired = await build(
            Object.assign(new LessonEntitlementEntity(), {
                learnerId: LEARNER,
                premiumUntil: new Date("2026-11-01T00:00:00.000Z"),
            }),
        )
        await expect(expired.hasActiveEntitlement(LEARNER)).resolves.toBe(false)
    })
})
