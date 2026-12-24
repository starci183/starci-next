import type { ListRowData } from "@starci/grammar/common"

/** One figure of a ribbon or of a figures section. */
export type ProgressFigureView = {
    readonly id: string
    readonly term: string
    readonly value: number
    readonly unit?: string
    readonly meta?: string
}

/** A link that ends the head row of a section. */
export type ProgressLinkView = { readonly label: string; readonly href: string }

/** One row of a progress list; a row with a percent draws a thin meter at its end. */
export type ProgressRowView = ListRowData & { readonly percent?: number }

/** One list section: its words, its rows and the line under it. */
export type ProgressListView = {
    readonly id: string
    readonly title: string
    readonly fact?: string
    readonly caption?: string
    readonly link?: ProgressLinkView
    readonly rows: ReadonlyArray<ProgressRowView>
    readonly empty: string
}

/** One entry of the activity timeline, in words. */
export type ProgressActivityEntry = {
    readonly id: string
    readonly title: string
    readonly at: string
    readonly when: string
}

type ProgressBlockViewFigures = {
    readonly title: string
    readonly items: ReadonlyArray<ProgressFigureView>
    readonly link?: ProgressLinkView
}

/** A part of the page: its figures and lists, or null when its source could not be read. */
export type ProgressBlockView = {
    /** The answer of the closed row of this part. */
    readonly summary: string
    readonly figures?: ProgressBlockViewFigures
    readonly lists: ReadonlyArray<ProgressListView>
}

/** What waits on the learner right now, in words. */
export type ProgressWaitingView = {
    readonly title: string
    readonly description?: string
    readonly href: string
}

/** The progress page as it is drawn. */
export type ProgressPageView = {
    readonly ribbon: ReadonlyArray<ProgressFigureView>
    readonly harness: ProgressBlockView | null
    readonly projects: ProgressBlockView | null
    /** The Practice and the Review part; undefined while the menu hides the part, null when its read failed. */
    readonly practice: ProgressBlockView | null | undefined
    readonly review: ProgressBlockView | null | undefined
    readonly activity: ReadonlyArray<ProgressActivityEntry>
    /** The answer of the closed activity row. */
    readonly activitySummary: string
    /** The cards due now, or null when nothing waits. */
    readonly waiting: ProgressWaitingView | null
    /** Set when nothing has been measured yet: the invitation rows stand in for the sections. */
    readonly firstVisit: ReadonlyArray<ListRowData> | null
    /** The plan line under the page title: "Goi mien phi" for a free learner, nothing for a subscriber. */
    readonly isFree: boolean
}

/** The fixed words of the progress page. */
export type ProgressLabels = {
    readonly title: string
    /** The title and the words of the whole page failing to read. */
    readonly pageError: string
    readonly pageErrorText: string
    readonly description: string
    readonly descriptionFree: string
    readonly descriptionFirst: string
    readonly loading: string
    readonly crumbLabel: string
    readonly crumbProfile: string
    readonly crumbHref: string
    readonly crumbSelf: string
    readonly ribbonLabel: string
    readonly harnessTitle: string
    readonly projectsTitle: string
    readonly practiceTitle: string
    readonly reviewTitle: string
    readonly activityTitle: string
    readonly activityLabel: string
    readonly activityEmpty: string
    readonly unavailable: string
    readonly retry: string
    readonly firstVisitTitle: string
    readonly firstVisitText: string
    /** The primary way in of a learner with nothing measured, and where it leads. */
    readonly firstVisitAction: string
    readonly firstVisitHref: string
    readonly firstVisitOthers: string
    /** The section of what waits, and its command. */
    readonly waitingTitle: string
    readonly waitingAction: string
    /** The name of the folded parts. */
    readonly detailsLabel: string
}
