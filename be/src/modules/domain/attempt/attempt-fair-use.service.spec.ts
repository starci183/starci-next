import { Test } from "@nestjs/testing"
import { FakeClock, builder, mockEntityManager } from "@starci/jest-preset"
import { LEARNER } from "@tests/fixtures/builders/attempt.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { AttemptFairUseService } from "./attempt-fair-use.service"
import { ATTEMPT_OPTIONS } from "./attempt.decorators"
import type { AttemptOptions } from "./attempt.options"

const NOW = new Date("2026-11-08T10:00:00.000Z")

/** Relayed runs nobody recorded: the daily limit never reads them. */
class NoRelayRuns {
    getRuns(): Promise<ReadonlyArray<never>> {
        return Promise.resolve([])
    }
}

const build = async (counted: number, overrides: Partial<AttemptOptions> = {}) => {
    const em = mockEntityManager()
    em.count.mockResolvedValue(counted)
    const moduleRef = await Test.createTestingModule({
        providers: [
            AttemptFairUseService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: ATTEMPT_OPTIONS, useValue: builder<AttemptOptions>({ relayRuns: NoRelayRuns })(overrides) },
        ],
    }).compile()
    return { fairUse: moduleRef.get(AttemptFairUseService), em }
}

describe("AttemptFairUseService isWithinDailyLimit", () => {
    it("counts the graded written answers since the start of the UTC day", async () => {
        const { fairUse, em } = await build(0)

        await expect(fairUse.isWithinDailyLimit(LEARNER)).resolves.toBe(true)

        expect(em.count).toHaveBeenCalled()
    })

    it("is out of turns at the default limit of 100", async () => {
        const { fairUse } = await build(100)

        await expect(fairUse.isWithinDailyLimit(LEARNER)).resolves.toBe(false)
    })

    it("has a turn left at 99 of the default 100", async () => {
        const { fairUse } = await build(99)

        await expect(fairUse.isWithinDailyLimit(LEARNER)).resolves.toBe(true)
    })

    it("holds the limit the app names", async () => {
        const { fairUse } = await build(3, { dailyGradingLimit: 3 })

        await expect(fairUse.isWithinDailyLimit(LEARNER)).resolves.toBe(false)
    })

    it("turns the coach off for everyone when the app names a limit of 0", async () => {
        const { fairUse } = await build(0, { dailyGradingLimit: 0 })

        await expect(fairUse.isWithinDailyLimit(LEARNER)).resolves.toBe(false)
    })
})
