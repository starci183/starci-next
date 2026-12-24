import type { NarrationTerm, NarratorView } from "../Narration"

/** One thing the learner built: the question that asked for it, what they did, what the user gains and where that case stands. */
export type CoursePatternStepView = {
    readonly id: string
    readonly question: string
    readonly did: string
    readonly gain: string
    readonly englishName: string
    readonly isGreen: boolean
    readonly stateLabel: string
}

/** What the recap page (page 6, the recap tab) draws in its main column. */
export type CoursePatternView = {
    readonly lead: string
    readonly question: string
    readonly asker: string
    readonly retell: ReadonlyArray<string>
    readonly concept: string
    readonly conceptBrief: string
    readonly steps: ReadonlyArray<CoursePatternStepView>
    readonly answer: string
    readonly terms: ReadonlyArray<NarrationTerm>
    readonly narrator: NarratorView
}

/** The words of the recap page. */
export type CoursePatternLabels = {
    readonly conceptTitle: string
    readonly conceptNote: string
    readonly stepsTitle: string
    readonly stepsNote: string
    readonly englishNote: string
    readonly stepsEmpty: string
    readonly answerTitle: string
    /** The answer's title while a question is still to pass. */
    readonly answerOpenTitle: string
    readonly didLabel: string
    readonly gainLabel: string
    readonly lockedNote: string
}
