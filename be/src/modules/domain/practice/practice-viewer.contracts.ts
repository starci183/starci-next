import type { PracticeLocale } from "./practice.contracts"

/** A public read of patterns that optionally names the signed-in viewer. */
export interface PracticeViewerReadParams {
    /** The learner, or undefined for a guest. */
    readonly learnerId?: string | undefined
    /** The locale of the text. */
    readonly locale: PracticeLocale
}

/** A public read of the problems of one pattern. */
export interface PracticeViewerPatternParams extends PracticeViewerReadParams {
    /** The pattern id. */
    readonly patternId: string
}

/** A public read of one problem. */
export interface PracticeViewerProblemParams extends PracticeViewerReadParams {
    /** The problem slug. */
    readonly slug: string
}
