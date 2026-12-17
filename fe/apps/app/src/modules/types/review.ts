/** The four self-grades of a revealed review item, as the door names them. */
export type ReviewGrade = "AGAIN" | "HARD" | "GOOD" | "EASY"

/** One item of the queue of the day. */
export type ReviewQueueItemView = {
    readonly itemId: string
    /** `flashcard` or `retrieval`. */
    readonly source: string
    readonly status: string
    readonly deckTitle: string | null
    readonly lessonTitle: string | null
    readonly level: string | null
    readonly question: string
    /** `direct`, `cloze` or `retrieval`. */
    readonly kind: string
    /** How many times the learner already reviewed it. */
    readonly reviewCount: number
    readonly dueOn: string
}

type ReviewTodayViewGoal = { readonly daily: number; readonly done: number }

/** The review of today: counts, the goal and the items (due first, then new, then locked). */
export type ReviewTodayView = {
    readonly date: string
    readonly due: number
    readonly overdue: number
    readonly newAvailable: number
    readonly goal: ReviewTodayViewGoal
    readonly items: ReadonlyArray<ReviewQueueItemView>
}

type RecallItemViewClozeItem = { readonly n: number; readonly choices: ReadonlyArray<string> }

/** The front of one item: the question and the cloze checks, never the answer. */
export type RecallItemView = {
    readonly itemId: string
    readonly source: string
    readonly question: string
    readonly level: string | null
    readonly tags: ReadonlyArray<string>
    readonly langs: ReadonlyArray<string>
    readonly cloze: ReadonlyArray<RecallItemViewClozeItem>
    readonly lessonId: string | null
    readonly activityId: string | null
    readonly deckTitle: string | null
    readonly lessonTitle: string | null
    readonly revision: number
    readonly flipped: boolean
}

/** The days until the next review for each grade. */
export type ReviewIntervalsView = {
    readonly again: number
    readonly hard: number
    readonly good: number
    readonly easy: number
}

/** The revealed answer of an item with the next interval of each grade. */
export type ReviewFlipView = {
    readonly itemId: string
    readonly answer: string
    readonly revision: number
    readonly intervals: ReviewIntervalsView
}

type ReviewGradeResultViewGoal = { readonly daily: number; readonly done: number }

/** What a stored grade answers. */
export type ReviewGradeResultView = {
    readonly itemId: string
    readonly status: string
    readonly step: number
    readonly dueOn: string
    readonly remainingToday: number
    readonly goal: ReviewGradeResultViewGoal
}

/** One flashcard deck. */
export type ReviewDeckSummaryView = {
    readonly deckId: string
    readonly course: string
    readonly title: string
    readonly description: string
    readonly difficulty: string
    readonly cardCount: number
    readonly added: boolean
    readonly track: ReadonlyArray<string>
}
