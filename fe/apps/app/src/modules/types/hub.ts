import type {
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

/** The words the hub is built with, resolved by the block from the `app.hub` catalog. */
export type HubWords = {
    /** The page subtitle, from the real number of learning parts ("5 learning parts, one streak"). */
    readonly pageSubtitle: (count: number) => string
    readonly streakUnit: (count: number) => string
    readonly streakLine: (week: string, longest: number, freezes: number) => string
    readonly weekValue: (done: number, goal: number) => string
    readonly goalValue: (days: number) => string
    readonly daysSummary: (studied: number) => string
    readonly pendingLine: (count: number) => string
    readonly dayCounted: string
    readonly dayMissed: string
    readonly dayFreeze: string
    readonly dayToday: string
    readonly weekday: Readonly<Record<"sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat", string>>
    readonly todayLeft: string
}

type HubScreenExperience = { readonly verified: number; readonly pendingLine: string }

/** The hub as it is drawn, every word resolved. */
export type HubScreen = {
    /** The page subtitle, counting the learning parts the read carries. */
    readonly subtitle: string
    /** The first thing left today, or undefined when today is done. */
    readonly next: HubNextView | undefined
    /** The caption of the today list: what keeps the streak. */
    readonly todayTitle: string
    /** The things left today after the next one. */
    readonly today: ReadonlyArray<HubTodayRow>
    /** Every learning part in the hub's order. */
    readonly parts: ReadonlyArray<HubPartView>
    readonly path: HubPathView | undefined
    readonly streak: HubStreakView
    /** The verified count and the waiting line, summed over the learning parts. */
    readonly experience: HubScreenExperience
}

type HubLabelSetSignedOut = { readonly title: string; readonly body: string; readonly action: string }
type HubLabelSetGuide = {
    readonly trigger: string
    readonly title: string
    readonly description: string
    readonly close: string
}

/** The fixed words of the hub screen. */
export type HubLabelSet = {
    readonly pageTitle: string
    readonly path: HubPathLabels
    readonly next: HubNextLabels
    readonly todayLabel: string
    readonly parts: HubPartsLabels
    readonly streak: HubStreakLabels
    readonly goal: HubGoalEditorLabels
    readonly experience: Omit<HubExperienceView, "verified" | "pendingLine">
    readonly guide: HubLabelSetGuide
    readonly signedOut: HubLabelSetSignedOut
}
