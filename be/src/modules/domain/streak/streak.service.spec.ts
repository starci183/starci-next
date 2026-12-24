import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { StreakErrorCode } from "./errors/streak.error"
import { StreakActionEntity } from "./persistence/entities/streak-action.entity"
import { StreakStateEntity } from "./persistence/entities/streak-state.entity"
import { STREAK_ACTION_KINDS, STREAK_SHARD_IDS, type StreakRules } from "./streak.contracts"
import { STREAK_OPTIONS } from "./streak.decorators"
import { StreakService } from "./streak.service"

const LEARNER = "20000000-0000-4000-8000-000000000001"
// 2026-11-11 (Wednesday) 10:00 in Ho Chi Minh City.
const NOW = new Date("2026-11-11T03:00:00.000Z")
const ZERO = { current: 0, longest: 0 }

interface StreakBuildOptions {
    readonly state?: StreakStateEntity
    readonly days?: ReadonlyArray<StreakActionEntity>
    readonly inserted?: boolean
    readonly missing?: boolean
}

interface StreakStateOverrides {
    readonly currentStreak?: number
    readonly longestStreak?: number
    readonly lastClosedDay?: string
    readonly freezesHeld?: number
    readonly shardCounters?: StreakStateEntity["shardCounters"]
    readonly reminder?: StreakStateEntity["reminder"]
}

const stateEntity = (overrides: StreakStateOverrides = {}): StreakStateEntity =>
    Object.assign(new StreakStateEntity(), {
        id: "state-1",
        learnerId: LEARNER,
        currentStreak: 2,
        longestStreak: 4,
        lastClosedDay: "2026-11-10",
        lastGrantWeek: "2026-11-09",
        weeklyGoal: 4,
        freezesHeld: 1,
        shardCounters: Object.fromEntries(STREAK_SHARD_IDS.map((shard) => [shard, ZERO])),
        freezeDays: [],
        badges: [],
        reminder: null,
        updatedAt: NOW,
        ...overrides,
    })

const actionEntity = (day: string, shard: string): StreakActionEntity =>
    Object.assign(new StreakActionEntity(), { day, shard })

const build = async (rows: StreakBuildOptions = {}, rules: Partial<StreakRules> = {}) => {
    const em = mockEntityManager({
        findOne: [StreakStateEntity, rows.missing === true ? null : (rows.state ?? stateEntity())],
        update: [StreakStateEntity, { affected: 1 }],
    })
    const insertRaw = rows.inserted === false ? [] : [{ day: "2026-11-11" }]
    const actions = rows.days ?? []
    queueQueryBuilders(
        em,
        Array.from({ length: 12 }, () => ({
            execute: { raw: insertRaw },
            getMany: actions,
        })),
    )
    fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            StreakService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: STREAK_OPTIONS, useValue: { rules } },
        ],
    }).compile()
    return { service: moduleRef.get(StreakService), em }
}

describe("StreakService recordStreakAction", () => {
    it("stores the action under its id for today and says it counted", async () => {
        const { service } = await build()

        const recorded = await service.recordStreakAction(LEARNER, "essentials", "graded-attempt", {
            actionId: "attempt-1",
            sourceRef: "lesson/x",
        })

        expect(recorded).toEqual({ counted: true, day: "2026-11-11" })
    })

    it("answers counted false for an action id it already has", async () => {
        const { service } = await build({ inserted: false })

        await expect(
            service.recordStreakAction(LEARNER, "review", "review-due-done", { actionId: "day-1" }),
        ).resolves.toEqual({ counted: false, day: "2026-11-11" })
    })

    it("counts an action of a closed day for today and keeps one of the open days", async () => {
        const { service } = await build()

        const late = await service.recordStreakAction(LEARNER, "projects", "project-run", {
            actionId: "a",
            at: new Date("2026-11-05T03:00:00.000Z"),
        })
        const open = await service.recordStreakAction(LEARNER, "projects", "project-run", {
            actionId: "b",
            at: new Date("2026-11-11T01:00:00.000Z"),
        })
        const future = await service.recordStreakAction(LEARNER, "projects", "project-run", {
            actionId: "c",
            at: new Date("2026-11-20T01:00:00.000Z"),
        })

        expect([late.day, open.day, future.day]).toEqual(["2026-11-11", "2026-11-11", "2026-11-11"])
    })

    it("refuses a shard or kind it does not count with STREAK_ACTION_UNKNOWN and stores nothing", async () => {
        const { service, em } = await build()

        await expect(service.recordStreakAction(LEARNER, "profile", "graded-attempt")).rejects.toMatchObject({
            code: StreakErrorCode.ActionUnknown,
        })
        await expect(service.recordStreakAction(LEARNER, "review", "page-view")).rejects.toMatchObject({
            code: StreakErrorCode.ActionUnknown,
        })
        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(STREAK_ACTION_KINDS).not.toContain("page-view")
    })
})

describe("StreakService recordProjectRun", () => {
    it("records the run as one project action under its reference, for the day it was accepted", async () => {
        const { service } = await build()
        const record = jest.spyOn(service, "recordStreakAction")

        await service.recordProjectRun({ learnerId: LEARNER, runRef: "ci:p:1", acceptedAt: "2026-11-11T03:00:00.000Z" })

        expect(record).toHaveBeenCalledWith(LEARNER, "projects", "project-run", {
            actionId: "ci:p:1",
            sourceRef: "ci:p:1",
            at: new Date("2026-11-11T03:00:00.000Z"),
        })
    })
})

describe("StreakService recordStreakAction badges", () => {
    it("grants the blazing-fox badge when today completes seven days", async () => {
        const { service, em } = await build({
            state: stateEntity({ currentStreak: 6, longestStreak: 6 }),
            days: [actionEntity("2026-11-11", "essentials")],
        })

        await service.recordStreakAction(LEARNER, "essentials", "graded-attempt", { actionId: "x" })

        expect(em.update).toHaveBeenCalledWith(
            StreakStateEntity,
            { learnerId: LEARNER },
            expect.objectContaining({ badges: ["blazing-fox"] }),
        )
    })
})

describe("StreakService summary", () => {
    it("reads the streak with today counted and saves the state the days were closed into", async () => {
        const { service, em } = await build({ days: [actionEntity("2026-11-11", "review")] })

        const summary = await service.summary(LEARNER)

        expect(summary).toMatchObject({ today: "2026-11-11", current: 3, longest: 4, todayCounted: true })
        expect(em.update).toHaveBeenCalledTimes(1)
    })

    it("starts from the fresh state when the lock finds no row", async () => {
        const { service } = await build({ missing: true })

        const summary = await service.summary(LEARNER)

        expect(summary).toMatchObject({ today: "2026-11-11", todayCounted: false, current: 0 })
    })

    it("counts zero for a shard the stored counters hold nothing for", async () => {
        const { service } = await build({ state: stateEntity({ shardCounters: {} }) })

        const summary = await service.summary(LEARNER)

        expect(summary.shardCounters.every((entry) => entry.current === 0 && entry.longest === 0)).toBe(true)
    })

    it("closes a missed day with a freeze when the state is behind", async () => {
        const { service } = await build({ state: stateEntity({ lastClosedDay: "2026-11-09" }), days: [] })

        const summary = await service.summary(LEARNER)

        expect(summary.freezes.held).toBe(0)
        expect(summary.current).toBe(2)
        expect(summary.days.find((day) => day.day === "2026-11-10")?.freezeUsed).toBe(true)
    })
})

describe("StreakService setGoal", () => {
    it("stores the goal and the reminder", async () => {
        const { service, em } = await build()

        const view = await service.setGoal(LEARNER, {
            activeDays: 5,
            reminder: { enabled: true, localTime: "20:30" },
        })

        expect(view).toEqual({ weeklyGoal: 5, reminder: { enabled: true, localTime: "20:30" } })
        expect(em.update).toHaveBeenCalledWith(
            StreakStateEntity,
            { learnerId: LEARNER },
            expect.objectContaining({ weeklyGoal: 5 }),
        )
    })

    it("keeps the reminder it has when none is given", async () => {
        const reminder = { enabled: false, localTime: "07:00" }
        const { service } = await build({ state: stateEntity({ reminder }) })

        await expect(service.setGoal(LEARNER, { activeDays: 2 })).resolves.toEqual({ weeklyGoal: 2, reminder })
    })

    it.each([1, 8, 3.5, Number.NaN])("refuses %s days with STREAK_GOAL_INVALID", async (activeDays) => {
        const { service } = await build()

        await expect(service.setGoal(LEARNER, { activeDays })).rejects.toMatchObject({
            code: StreakErrorCode.GoalInvalid,
        })
    })

    it("refuses a reminder time that is not HH:MM", async () => {
        const { service } = await build()

        await expect(
            service.setGoal(LEARNER, { activeDays: 4, reminder: { enabled: true, localTime: "25:00" } }),
        ).rejects.toMatchObject({ code: StreakErrorCode.GoalInvalid })
    })
})

describe("StreakService rules", () => {
    it("takes the freeze limits the app passes", async () => {
        const { service } = await build(
            { state: stateEntity({ lastClosedDay: "2026-11-09", freezesHeld: 0 }) },
            { maxFreezes: 0 },
        )

        const summary = await service.summary(LEARNER)

        expect(summary.current).toBe(0)
    })
})
