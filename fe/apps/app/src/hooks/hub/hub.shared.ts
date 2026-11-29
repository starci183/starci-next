import type {
    HubDayView,
    HubExperienceView,
    HubGoalEditorLabels,
    HubNextLabels,
    HubNextView,
    HubPartView,
    HubPartsLabels,
    HubPathLabels,
    HubPathView,
    HubStreakLabels,
    HubStreakView,
    HubTodayRow,
} from "@starci-next/ui"
import type { LearnerHub } from "@/hooks/swr"
import { ApiFailure } from "@/modules/failure"

/** The words the hub is built with, resolved by the block from the `app.hub` catalog. */
export type HubWords = {
    /** The page subtitle, from the real number of learning parts ("5 learning parts, one streak"). */
    readonly pageSubtitle: (count: number) => string
    readonly streakUnit: (count: number) => string
    readonly streakLine: (longest: number, freezes: number) => string
    readonly weekValue: (done: number, goal: number) => string
    readonly dayCounted: string
    readonly dayMissed: string
    readonly dayFreeze: string
    readonly dayToday: string
    readonly weekday: Readonly<Record<"sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat", string>>
    readonly todayLeft: (count: number) => string
}

/** The hub as it is drawn, every word resolved. */
export type HubScreen = {
    /** The page subtitle, counting the learning parts the read carries. */
    readonly subtitle: string
    /** The first thing left today, or undefined when today is done. */
    readonly next: HubNextView | undefined
    /** The caption of the today list: how many things are left to keep the streak (the next one included). */
    readonly todayTitle: string
    /** The things left today after the next one. */
    readonly today: ReadonlyArray<HubTodayRow>
    /** Every learning part in the hub's order. */
    readonly parts: ReadonlyArray<HubPartView>
    readonly path: HubPathView | undefined
    readonly streak: HubStreakView
    /** The verified and pending experience counts, summed over the learning parts, without the words. */
    readonly experience: { readonly verified: number; readonly pending: number }
}

/** The fixed words of the hub screen. */
export type HubLabelSet = {
    readonly pageTitle: string
    readonly path: HubPathLabels
    readonly next: HubNextLabels
    readonly todayLabel: string
    readonly todayEmpty: string
    readonly parts: HubPartsLabels
    readonly streak: HubStreakLabels
    readonly goal: HubGoalEditorLabels
    readonly experience: Omit<HubExperienceView, "verified" | "pending">
    readonly guide: {
        readonly trigger: string
        readonly title: string
        readonly description: string
        readonly close: string
    }
    readonly signedOut: { readonly title: string; readonly body: string; readonly action: string }
}

/** One learning part of the read. */
type HubShard = LearnerHub["shards"][number]

/** One thing left today in the read. */
type HubTodayEntry = LearnerHub["today"][number]

/** The weekday keys, indexed like `Date#getUTCDay`. */
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const

/** The weekday key of a calendar day written `YYYY-MM-DD`; the day is read as a plain date, never shifted by a zone. */
const weekdayOf = (day: string): (typeof WEEKDAYS)[number] =>
    WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()] ?? "mon"

/** The state of one day of the strip: counted, covered by a freeze, today still open, or missed. */
const dayStateOf = (counted: boolean, freezeUsed: boolean, isLast: boolean): HubDayView["state"] => {
    if (counted) return "counted"
    if (freezeUsed) return "freeze"
    return isLast ? "today" : "missed"
}

/** The seven days of the strip. */
const daysOf = (hub: LearnerHub, words: HubWords): ReadonlyArray<HubDayView> => {
    const spoken = {
        counted: words.dayCounted,
        freeze: words.dayFreeze,
        today: words.dayToday,
        missed: words.dayMissed,
    }
    const last = hub.streak.days.length - 1
    return hub.streak.days.map((entry, index) => {
        const state = dayStateOf(entry.counted, entry.freezeUsed, index === last)
        return { id: entry.day, label: words.weekday[weekdayOf(entry.day)], state, title: spoken[state] }
    })
}

/** The streak: the current run as a figure with its unit, the best run with the freezes left, the stored week against its goal and the strip. */
const streakOf = (hub: LearnerHub, words: HubWords): HubStreakView => ({
    currentFigure: String(hub.streak.current),
    currentUnit: words.streakUnit(hub.streak.current),
    line: words.streakLine(hub.streak.longest, hub.streak.freezes.held),
    weekDone: hub.streak.week.activeDays,
    weekGoal: hub.streak.week.goal,
    weekLabel: words.weekValue(hub.streak.week.activeDays, hub.streak.week.goal),
    days: daysOf(hub, words),
})

/** The experience counts of the learner, summed over the learning parts whose experience read answered. */
const experienceOf = (hub: LearnerHub): HubScreen["experience"] =>
    hub.shards.reduce(
        (sum, shard) => ({
            verified: sum.verified + (shard.experience?.verified ?? 0),
            pending: sum.pending + (shard.experience?.pending ?? 0),
        }),
        { verified: 0, pending: 0 },
    )

/** The active path, or undefined when the learner follows none. */
const pathOf = (hub: LearnerHub): HubPathView | undefined =>
    hub.activePath === null ? undefined : { title: hub.activePath.title, next: hub.activePath.next }

/** The learning parts in the hub's order (the stored `order`, from 1). */
const shardsInOrder = (hub: LearnerHub): ReadonlyArray<HubShard> => [...hub.shards].sort((a, b) => a.order - b.order)

/** The part a today entry belongs to, when the read carries it. */
const shardOf = (hub: LearnerHub, entry: HubTodayEntry): HubShard | undefined =>
    hub.shards.find((shard) => shard.shard === entry.shard)

/** The stored count behind a part's line, only when the part has a total to measure against; never invented. */
const meterOf = (shard: HubShard): HubPartView["meter"] => {
    const { value, total } = shard.progress
    return value === null || total === null || total <= 0 ? undefined : { value: Math.min(value, total), total }
}

/** One learning part as its card draws it: a part that is not live yet has no link; an unavailable one keeps its words, never a number. */
const partOf = (shard: HubShard): HubPartView => {
    const meter = shard.unavailable ? undefined : meterOf(shard)
    return {
        id: shard.shard,
        shard: shard.shard,
        label: shard.label,
        progressLabel: shard.progress.label,
        isCountedToday: shard.todayCounted,
        isUnavailable: shard.unavailable,
        ...(meter === undefined ? {} : { meter }),
        ...(shard.status === "live" ? { href: shard.route } : {}),
    }
}

/** The first thing left today, drawn prominently: its part's progress line rides as the caption when the part's numbers were read. */
const nextOf = (hub: LearnerHub): HubNextView | undefined => {
    const [first] = hub.today
    if (first === undefined) return undefined
    const shard = shardOf(hub, first)
    return {
        title: first.title,
        shard: first.shard,
        href: first.link,
        ...(shard === undefined || shard.unavailable ? {} : { caption: shard.progress.label }),
    }
}

/** A today entry as a row of the list: the part's name rides as its badge. */
const todayRowOf = (hub: LearnerHub, entry: HubTodayEntry, index: number): HubTodayRow => ({
    id: `${entry.shard}-${entry.kind}-${index}`,
    title: entry.title,
    shard: entry.shard,
    part: shardOf(hub, entry)?.label ?? entry.shard,
    href: entry.link,
})

/** The learning parts hidden for now, with their today items (owner 2026-11-29: "xóa tạm ôn thẻ luyện code đi"): Luyện code and Ôn tập. */
const HIDDEN_SHARDS: ReadonlySet<string> = new Set(["practice", "review"])

/** The hub without the hidden parts: their shards and their today items are left out, so the subtitle, the next item and the counts follow. */
const visibleOf = (hub: LearnerHub): LearnerHub => ({
    ...hub,
    shards: hub.shards.filter((shard) => !HIDDEN_SHARDS.has(shard.shard)),
    today: hub.today.filter((entry) => !HIDDEN_SHARDS.has(entry.shard)),
})

/** Builds everything the hub draws from the one read and the resolved words: the next thing, the rest of today, the parts and the aside. */
export const hubScreenOf = (read: LearnerHub, words: HubWords): HubScreen => screenOf(visibleOf(read), words)

/** The hub screen of the visible parts. */
const screenOf = (hub: LearnerHub, words: HubWords): HubScreen => ({
    subtitle: words.pageSubtitle(hub.shards.length),
    next: nextOf(hub),
    todayTitle: words.todayLeft(hub.today.length),
    today: hub.today.slice(1).map((entry, index) => todayRowOf(hub, entry, index + 1)),
    parts: shardsInOrder(hub).map((shard) => partOf(shard)),
    path: pathOf(hub),
    streak: streakOf(hub, words),
    experience: experienceOf(hub),
})

/** The stable code the goal door answers for a number of days outside 2 to 7. */
const GOAL_INVALID_CODE = "STREAK_GOAL_INVALID"

/** True when the failure says the chosen weekly goal is outside 2 to 7. */
export const isGoalInvalid = (error: unknown): boolean =>
    error instanceof ApiFailure && error.code === GOAL_INVALID_CODE
