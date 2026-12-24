import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { StreakError, StreakErrorCode } from "./errors/streak.error"
import { StreakActionEntity } from "./persistence/entities/streak-action.entity"
import { StreakStateEntity } from "./persistence/entities/streak-state.entity"
import {
    STREAK_ACTION_KINDS,
    STREAK_BADGE_DAYS,
    STREAK_BLAZING_FOX,
    STREAK_SHARD_IDS,
    type StreakActionDays,
    type StreakActionRef,
    type StreakProjectRun,
    type StreakGoalChange,
    type StreakGoalView,
    type StreakRecorded,
    type StreakRules,
    type StreakShard,
    type StreakState,
    type StreakSummary,
} from "./streak.contracts"
import { InjectStreakOptions } from "./streak.decorators"
import { DEFAULT_STREAK_RULES, type StreakOptions } from "./streak.options"
import { advanceState, countersOf, initialState } from "./streak-advance.policy"
import { addDays, dayOf, earlierDay } from "./streak-day.policy"
import { viewOf } from "./streak-view.policy"

/** The most day rows one read loads. */
const DAY_ROWS_MAX = 500

/** How far back the actions are read beyond the open days: the week before the first closed day, for the earned freeze. */
const WEEK_BEFORE = 7

/** The window of days the screens show. */
const WINDOW_DAYS = 30

const REMINDER_TIME = /^([01]\d|2[0-3]):[0-5]\d$/u

/** What one transaction works on: the state brought up to today and the actions it was brought up with. */
interface Loaded {
    readonly state: StreakState
    readonly days: StreakActionDays
    readonly today: string
}

const stateOf = (row: StreakStateEntity): StreakState => ({
    current: row.currentStreak,
    longest: row.longestStreak,
    lastClosedDay: row.lastClosedDay,
    lastGrantWeek: row.lastGrantWeek,
    weeklyGoal: row.weeklyGoal,
    freezesHeld: row.freezesHeld,
    shardCounters: countersOf((shard) => row.shardCounters[shard] ?? { current: 0, longest: 0 }),
    freezeDays: row.freezeDays,
    badges: row.badges,
    reminder: row.reminder,
})

const SHARD_SET: ReadonlySet<string> = new Set(STREAK_SHARD_IDS)

const isKnownShard = (value: string): value is StreakShard => SHARD_SET.has(value)

const daysOf = (rows: ReadonlyArray<StreakActionEntity>): StreakActionDays => {
    const grouped = new Map<string, Set<StreakShard>>()
    for (const row of rows) {
        if (!isKnownShard(row.shard)) continue
        const set = grouped.get(row.day) ?? new Set<StreakShard>()
        set.add(row.shard)
        grouped.set(row.day, set)
    }
    return grouped
}

/** The shard ids as plain text, to look up a name that came from a caller. */
const SHARD_NAMES: ReadonlyArray<string> = STREAK_SHARD_IDS

/** The action kinds as plain text, to look up a name that came from a caller. */
const ACTION_KIND_NAMES: ReadonlyArray<string> = STREAK_ACTION_KINDS

@Injectable()
/**
 * The one streak of the whole app. A day counts only when a part stored a meaningful action that day (an item review
 * session completed, a graded attempt or a project run); page views never count. Days and
 * weeks are Asia/Ho_Chi_Minh, weeks start on Monday. Days close lazily on every read and record, so there is no clock job.
 * Nothing here ever creates or verifies an experience item.
 */
export class StreakService {
    private readonly rules: StreakRules

    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectStreakOptions() options: StreakOptions,
    ) {
        this.rules = { ...DEFAULT_STREAK_RULES, ...options.rules }
    }

    /**
     * The producer port every learning part calls after it has stored a meaningful action:
     * `recordStreakAction(learnerId, shard, kind, { actionId, sourceRef, at })`. A repeat of the same `actionId` of a learner
     * counts once and answers `counted: false`; without an `actionId` every call is a new action. The shard and the kind must be
     * ones the streak knows, otherwise STREAK_ACTION_UNKNOWN. An action of a day already closed counts for today.
     */
    recordStreakAction(
        learnerId: string,
        shard: string,
        kind: string,
        ref: StreakActionRef = {},
    ): Promise<StreakRecorded> {
        if (!SHARD_NAMES.includes(shard) || !ACTION_KIND_NAMES.includes(kind))
            return Promise.reject(new StreakError({ code: StreakErrorCode.ActionUnknown }))
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const loaded = await this.load(manager, learnerId, now)
            const wanted = ref.at === undefined ? loaded.today : dayOf(ref.at)
            const open = addDays(loaded.state.lastClosedDay, 1)
            const day = wanted < open || wanted > loaded.today ? loaded.today : wanted
            const inserted = await manager
                .createQueryBuilder(StreakActionEntity, "action")
                .insert()
                .into(StreakActionEntity)
                .values({
                    learnerId,
                    actionId: ref.actionId ?? (() => "gen_random_uuid()::text"),
                    shard,
                    kind,
                    sourceRef: ref.sourceRef ?? null,
                    day,
                    recordedAt: now,
                })
                .orIgnore()
                .returning("day")
                .execute()
            const days = daysOf(await this.actionRows(manager, learnerId, loaded.state, loaded.today))
            const state = this.withBadges(loaded.state, days, loaded.today)
            await this.save(manager, learnerId, state, now)
            return { counted: Array.isArray(inserted.raw) && inserted.raw.length > 0, day }
        })
    }

    /**
     * Counts an accepted project run, told by the career side: the run is the action, so one told or delivered again counts once.
     * It counts for the day it was accepted, or for today when that day is already closed.
     */
    async recordProjectRun(run: StreakProjectRun): Promise<void> {
        await this.recordStreakAction(run.learnerId, "projects", "project-run", {
            actionId: run.runRef,
            sourceRef: run.runRef,
            at: new Date(run.acceptedAt),
        })
    }

    /** The streak of a learner as the screens show it: counters, the last 30 days, the week, the freezes and the badges. */
    summary(learnerId: string): Promise<StreakSummary> {
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const loaded = await this.load(manager, learnerId, now)
            const days = daysOf(await this.actionRows(manager, learnerId, loaded.state, loaded.today))
            const state = this.withBadges(loaded.state, days, loaded.today)
            await this.save(manager, learnerId, state, now)
            return viewOf(state, days, loaded.today)
        })
    }

    /** Sets the weekly goal (2 to 7 active days) and, when given, the reminder, which is stored and never acted on here. */
    setGoal(learnerId: string, change: StreakGoalChange): Promise<StreakGoalView> {
        const { activeDays, reminder } = change
        if (
            !Number.isInteger(activeDays) ||
            activeDays < 2 ||
            activeDays > 7 ||
            (reminder !== undefined && reminder !== null && !REMINDER_TIME.test(reminder.localTime))
        )
            return Promise.reject(new StreakError({ code: StreakErrorCode.GoalInvalid }))
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const loaded = await this.load(manager, learnerId, now)
            const state: StreakState = {
                ...loaded.state,
                weeklyGoal: activeDays,
                reminder: reminder ?? loaded.state.reminder,
            }
            await this.save(manager, learnerId, state, now)
            return { weeklyGoal: state.weeklyGoal, reminder: state.reminder }
        })
    }

    /** Creates the state of a new learner, locks it, and brings it up to today. */
    private async load(manager: EntityManager, learnerId: string, now: Date): Promise<Loaded> {
        const today = dayOf(now)
        const fresh = initialState(today, this.rules)
        await manager
            .createQueryBuilder(StreakStateEntity, "state")
            .insert()
            .into(StreakStateEntity)
            .values({
                learnerId,
                currentStreak: 0,
                longestStreak: 0,
                lastClosedDay: fresh.lastClosedDay,
                lastGrantWeek: fresh.lastGrantWeek,
                weeklyGoal: fresh.weeklyGoal,
                freezesHeld: fresh.freezesHeld,
                shardCounters: fresh.shardCounters,
                freezeDays: [],
                badges: [],
                reminder: null,
                updatedAt: now,
            })
            .orIgnore()
            .execute()
        const row = await manager.findOne(StreakStateEntity, {
            where: { learnerId },
            lock: { mode: "pessimistic_write" },
        })
        const stored = row === null ? fresh : stateOf(row)
        const days = daysOf(await this.actionRows(manager, learnerId, stored, today))
        return { state: advanceState(stored, days, today, this.rules), days, today }
    }

    /** Reads the days with actions from the week before the first open day, and the 30-day window, through today. */
    private actionRows(
        manager: EntityManager,
        learnerId: string,
        state: StreakState,
        today: string,
    ): Promise<Array<StreakActionEntity>> {
        const needed = addDays(state.lastClosedDay, 1 - WEEK_BEFORE)
        const window = addDays(today, 1 - WINDOW_DAYS)
        return manager
            .createQueryBuilder(StreakActionEntity, "action")
            .select(["action.day", "action.shard"])
            .where("action.learnerId = :learnerId", { learnerId })
            .andWhere("action.day >= :from AND action.day <= :to", { from: earlierDay(needed, window), to: today })
            .orderBy("action.day", "ASC")
            .take(DAY_ROWS_MAX)
            .getMany()
    }

    /** Grants the blazing-fox badge once the streak, today included, reaches seven days. */
    private withBadges(state: StreakState, days: StreakActionDays, today: string): StreakState {
        const current = state.current + (days.has(today) ? 1 : 0)
        return current >= STREAK_BADGE_DAYS && !state.badges.includes(STREAK_BLAZING_FOX)
            ? { ...state, badges: [...state.badges, STREAK_BLAZING_FOX] }
            : state
    }

    /** Writes the state. */
    private async save(manager: EntityManager, learnerId: string, state: StreakState, now: Date): Promise<void> {
        await manager.update(
            StreakStateEntity,
            { learnerId },
            {
                currentStreak: state.current,
                longestStreak: state.longest,
                lastClosedDay: state.lastClosedDay,
                lastGrantWeek: state.lastGrantWeek,
                weeklyGoal: state.weeklyGoal,
                freezesHeld: state.freezesHeld,
                shardCounters: state.shardCounters,
                freezeDays: [...state.freezeDays],
                badges: [...state.badges],
                reminder: state.reminder,
                updatedAt: now,
            },
        )
    }
}
