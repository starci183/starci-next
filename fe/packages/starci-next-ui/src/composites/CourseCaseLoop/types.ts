import type { NarratorView, NarrationTerm } from "../Narration"

/** Where a case stands for the learner: locked until the case before it is green, open, red or green, or a run that stopped with an error. */
export type CourseCaseStatus = "locked" | "open" | "red" | "green" | "error"

/** One case as a row of the list. */
export type CourseCaseRowView = {
    readonly id: string
    readonly title: string
    readonly status: CourseCaseStatus
    /** The status in words. */
    readonly statusLabel: string
    /** The case whose detail stands under its row. */
    readonly isSelected: boolean
}

/** A command the learner types in their own terminal: what it does and the line itself. */
export type CourseCommandView = {
    readonly id: string
    readonly title: string
    readonly note: string
    readonly command: string
}

/** One level of the hint ladder: its words are present only when the level was opened. */
export type CourseHintLevelView = {
    readonly level: number
    readonly title: string
    /** The text of an opened level; empty while closed. */
    readonly text: string
    readonly isOpen: boolean
    /** True for the one level that may be opened now: the first closed one, when the case is open. */
    readonly isNext: boolean
    /** True while the level is being opened. */
    readonly isOpening: boolean
    /** The line that stands in place of the button while the level waits for a run after the level below ("Chay lai sau khi sua…"); empty otherwise. */
    readonly lockedNote: string
}

/** The reset to the reference step: its command and the line that says where the learner's file is kept. */
export type CourseResetView = {
    readonly command: CourseCommandView
    readonly warning: string
}

/** The case on screen: what it asks, how it stands and what the learner can do next. */
/** One thing a case checks, with where the last run left it and the words of that state. */
export type CourseInvariantView = {
    readonly text: string
    readonly state: "done" | "error" | "notRun"
    readonly stateLabel: string
}

/** One side of a case before or after its fix: the steps in order, what comes out, and what it costs or gains. Strings carry inline marks. */
export type CourseCaseSideView = {
    readonly steps: ReadonlyArray<string>
    readonly result: string
    /** What it costs (before the fix) or what it gains (after it). */
    readonly outcome: string
}

/**
 * An unhappy case before and after its fix. The "before" side is
 * open from the start; the fix, the "after" side and the idea come only once the case is revealed (green once, or the solution opened),
 * and are undefined until then.
 */
export type CourseCaseBeforeAfterView = {
    readonly before: CourseCaseSideView
    /** How the fix goes; empty when the record has none or the case is not revealed. */
    readonly fix: string
    /** The system after the fix; undefined until the case is revealed. */
    readonly after: CourseCaseSideView | undefined
    /** The one idea the case proves; empty until the case is revealed. */
    readonly idea: string
    /**
     * True for a happy case's short block (owner 2026-11-28): no steps and no fix, only what the starter code costs (`before.outcome`) and
     * the idea the case proves, both told after the case's first run because they give away its prediction. The page then draws "Chua sua
     * thi hong" and "Ca nay chung minh" and no before-and-after comparison.
     */
    readonly isShort?: boolean
}

type CoursePredictViewOptionsItem = { readonly id: string; readonly label: string }

/**
 * The question a case asks before its first run (owner 2026-11-28, PRIMM): `ask` shows it with its options before the learner chose,
 * `chosen` the one line of what they chose until the run, `told` the guess against the real outcome with one sentence on why.
 */
export type CoursePredictView = {
    readonly mode: "ask" | "chosen" | "told"
    readonly question: string
    readonly options: ReadonlyArray<CoursePredictViewOptionsItem>
    /** True while a choice is being stored. */
    readonly isPending: boolean
    /** The line of `chosen` ("Em doan: …") and `told` ("Em doan … · Production …"); empty while asking. */
    readonly summary: string
    /** One sentence on why the code gave the real outcome, inline marks; empty until told. */
    readonly why: string
}

/** One line of "What just happened": what one service logged (or the condition that broke), with the figures beside it. */
export type CourseTimelineEventView = {
    readonly id: string
    /** The service that logged it (drawn as code); empty on the line where the case's condition broke. */
    readonly service: string
    /** What happened, in the lab's words. */
    readonly text: string
    /** The small line under it: when, what kind, the money and the status, already in words. */
    readonly meta: string
    /** True on the line where the case's condition broke: drawn in the danger tone. */
    readonly isBroken?: boolean
}

/**
 * The timeline of the learner's newest red run of a case ("What just happened", owner 2026-11-28: like Maelstrom's message diagrams): the requests,
 * responses, injected faults and database writes the lab logged across its services, in time order, ending on the condition that broke.
 */
export type CourseRunTimelineView = {
    readonly title: string
    readonly events: ReadonlyArray<CourseTimelineEventView>
}

/** Detailed view model of one course case rendered inside {@link CourseCaseLoop}. */
export type CourseCaseDetailView = {
    readonly id: string
    readonly status: CourseCaseStatus
    /** The line that says a locked case opens later; empty otherwise. */
    readonly lockedNote: string
    /** The interviewer's follow-up question the case answers; empty when the record has none. A quote: plain text. */
    readonly question: string
    /** Who asks it, as the source of the question's Quote: the mentor himself ("Mentor StarCi · CTO nivo.vn"). */
    readonly asker: string
    /** The mentor who asks (photo, "Mentor StarCi", "CTO nivo.vn"), repeated over each question the case opens with. */
    readonly narrator: NarratorView
    /** The situation the case creates, one line of narration (inline markdown, lessons.md §9); empty when the record has none. */
    readonly situation: string
    /** The narration's keywords and their notes, in the reader's language: the case is one section, each marked where it first stands. */
    readonly terms: ReadonlyArray<NarrationTerm>
    /** What must hold, each marked by the last run: held, broken, or not run yet (owner 2026-11-27: every check lit on its own). */
    readonly invariants: ReadonlyArray<CourseInvariantView>
    /** The chaos switched on while the case runs, in plain words; empty for a case with none. */
    readonly chaos: ReadonlyArray<string>
    /** The command that runs the case on the learner's machine. */
    readonly run: CourseCommandView | undefined
    /** The hint ladder: undefined for a happy case, which needs none. */
    readonly hints: ReadonlyArray<CourseHintLevelView> | undefined
    /** The command that shows the reference fix once the case was green. */
    readonly diff: CourseCommandView | undefined
    /** The way back to the reference step when the learner is stuck. */
    readonly reset: CourseResetView | undefined
    /** The case before and after its fix; undefined for a case without one (every happy case), and nothing extra is drawn then. */
    readonly beforeAfter: CourseCaseBeforeAfterView | undefined
    /** True for an unhappy case: its first part is titled "what happens" (the story) even while its before-and-after block is held back. */
    readonly isStory?: boolean | undefined
    /** What happened in the newest red run; undefined for a case that is not red, a run with no timeline yet, and every green case (nothing extra is drawn). */
    readonly timeline: CourseRunTimelineView | undefined
    /** The question asked before the case's first run; undefined for a case that asks none, or once it is skipped. */
    readonly predict: CoursePredictView | undefined
}

/** What a loop page draws: the cases in order and the one selected. */
export type CourseCaseLoopView = {
    readonly cases: ReadonlyArray<CourseCaseRowView>
    /** The line under the cases: how many pass and what opens once all do. */
    readonly progress: string
    readonly selected: CourseCaseDetailView | undefined
    /** The line above the list that says what this loop is. */
    readonly intro: string
    /** The note under the list: the lab's AI tools; undefined on a loop that offers none. */
    readonly mcp: CourseCommandView | undefined
}

/** Copy of a command line. */
export type CourseCopyLabels = {
    readonly copy: string
    readonly copied: string
    readonly copyFailed: string
}

/** The words of a loop page. */
export type CourseCaseLoopLabels = {
    /** The loop's name with its count ("Unhappy path · 7 of 7 cases passed"): the accordion's accessible name, never a drawn heading (it repeats the tab). */
    readonly listTitle: string
    /** The count alone ("7 tren 7 ca da qua"), drawn as the caption meta line above the cases. */
    readonly countLine: string
    readonly empty: string
    /** The three parts of a case, each led by its round number (owner 2026-11-28): the situation, the conditions, the check. */
    readonly situationTitle: string
    readonly checkTitle: string
    /** The one quiet line that opens the way back to the reference step. */
    readonly stuckTitle: string
    /** The same fold once the case is revealed: the fix is told above it, what is left to get is the file. */
    readonly solutionFileTitle: string
    readonly invariantsTitle: string
    readonly noInvariants: string
    readonly chaosTitle: string
    readonly noChaos: string
    readonly hintsTitle: string
    readonly openHint: (level: number) => string
    /** The quiet command that skips the prediction question. */
    readonly predictSkip: string
    readonly copy: CourseCopyLabels
    /** The words of a case's before-and-after parts. */
    readonly beforeAfter: CourseBeforeAfterLabels
}

/** The words of a case's before-and-after parts (owner 2026-11-28). */
export type CourseBeforeAfterLabels = {
    /** The first part's title on a case that has the block ("Chuyen xay ra"), in place of the plain situation title. */
    readonly storyTitle: string
    /** The part that tells what breaks while the code is not fixed ("Chua sua thi hong"). */
    readonly brokenTitle: string
    /** The part that tells how the fix goes ("Sua the nao"). */
    readonly fixTitle: string
    /** The line that stands in the fix part until the case is revealed. */
    readonly fixLocked: string
    readonly beforeTitle: string
    readonly afterTitle: string
    /** The words before a side's result ("Ket qua"). */
    readonly resultLabel: string
    /** The words before what the fix gains ("Duoc gi"). */
    readonly gainLabel: string
    /** The source of the idea's quote ("Ca nay chung minh"). */
    readonly ideaTitle: string
}
