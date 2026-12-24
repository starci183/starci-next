import type { DataSlot, SlotLabels } from "@starci-next/ui"

/** Current state of the learner's daily review hub. */
export type ReviewTodayState = "due" | "done" | "nothing" | "first"

interface ReviewTodayFigure {
    readonly id: string
    readonly term: string
    readonly value: string
    /** The total the value counts towards, in the lighter face. */
    readonly unit?: string
}

interface ReviewTodayRow {
    readonly id: string
    readonly title: string
    readonly description: string
    readonly badge: string
    readonly tone: "warning" | "accent" | "neutral"
}

interface ReviewTodayBar {
    readonly id: string
    readonly label: string
    readonly value: number
    readonly valueLabel: string
}

/** Resolved view data inside the daily review slot. */
export interface ReviewTodayScreenView {
    readonly state: ReviewTodayState
    readonly figures: ReadonlyArray<ReviewTodayFigure>
    readonly rows: ReadonlyArray<ReviewTodayRow>
    readonly total: number
    readonly moreLine: string
    /** The value of the goal row. */
    readonly goalAnswer: string
    /** The value of the decks row. */
    readonly decksAnswer: string
    readonly areDecksFailed: boolean
    /** The answer the closed recall row shows. */
    readonly recallAnswer: string
    readonly isRecallFailed: boolean
    readonly bars: ReadonlyArray<ReviewTodayBar>
}

/** Primary header action descriptor for {@link ReviewTodayBase}. */
export interface ReviewTodayPrimaryAction {
    readonly label: string
    readonly href: string
    readonly intent: "commit" | "neutral"
}

interface ReviewTodayHeader {
    readonly title: string
    readonly meta: string | undefined
    readonly primary: ReviewTodayPrimaryAction | null
}

/** The words of the daily review hub. */
export type ReviewTodayLabels = Readonly<
    Record<
        | "breadcrumbs"
        | "crumbLearn"
        | "figuresLabel"
        | "listTitle"
        | "listLabel"
        | "doneTitle"
        | "doneBody"
        | "nothingTitle"
        | "nothingBody"
        | "nothingAction"
        | "recallTitle"
        | "recallLabel"
        | "recallNote"
        | "recallEmpty"
        | "goalTitle"
        | "goalChange"
        | "mineTitle"
        | "decksTitle"
        | "decksManage"
        | "unread"
        | "retry"
        | "howTitle"
        | "howBody"
        | "goalFirstTitle"
        | "goalFirstNote"
        | "dialogTitle"
        | "dialogBody"
        | "dialogCancel"
        | "dialogClose"
        | "dialogSave"
        | "dialogOther"
        | "dialogOtherLabel"
        | "goalOptionsLabel"
        | "errorText"
        | "saveFailed"
        | "recallError",
        string
    >
>

interface ReviewTodayGoalOption {
    readonly id: string
    readonly label: string
}

interface ReviewTodayData {
    readonly header: ReviewTodayHeader
    readonly slot: DataSlot<ReviewTodayScreenView>
    readonly placeholder: ReviewTodayScreenView
    readonly slotLabels: SlotLabels
    readonly labels: ReviewTodayLabels
    readonly goalOptions: ReadonlyArray<ReviewTodayGoalOption>
    readonly goalChoice: string
    readonly goalCustom: number
    readonly isGoalOpen: boolean
    readonly isGoalSaving: boolean
    readonly isGoalFailed: boolean
    readonly sessionHref: string
    readonly decksHref: string
}

interface ReviewTodayHandlers {
    readonly retry: () => void
    readonly openGoal: () => void
    readonly closeGoal: () => void
    readonly chooseGoal: (value: string) => void
    readonly setCustom: (value: number) => void
    readonly saveGoal: () => void
    readonly quickGoal: (value: string) => void
    readonly retryDecks: () => void
    readonly retryStats: () => void
}

/** Props for {@link ReviewTodayBase}: the resolved screen of the day. */
export interface ReviewTodayBaseProps {
    readonly props: ReviewTodayData
    readonly on: ReviewTodayHandlers
}
