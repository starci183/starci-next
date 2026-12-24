import type { NarrationTerm } from "../Narration"

/** A link into a repo to compare with: the path it opens, as the reader sees it, and where it goes. */
export type CourseProductionLinkView = {
    readonly path: string
    readonly url: string
}

/** One language folder of the StarCi standard. */
export type CourseProductionVariantView = {
    readonly lang: string
    readonly label: string
    readonly status: "ready" | "soon"
    readonly folder: string
}

/** The StarCi standard of the lesson, the first repo to compare with. */
export type CourseProductionStandardView = {
    readonly name: string
    readonly lang: string
    readonly meta: string
    readonly note: string
    readonly command: string
    readonly link: CourseProductionLinkView | undefined
    readonly variants?: ReadonlyArray<CourseProductionVariantView>
    readonly stack?: ReadonlyArray<string>
    readonly libs?: ReadonlyArray<string>
}

/** One public repo that runs the same idea for real users. */
export type CourseProductionRepoView = {
    readonly id: string
    readonly name: string
    readonly meta: string
    readonly note: string
    readonly links: ReadonlyArray<CourseProductionLinkView>
}

/** What the submit page draws once the learner's code passed: the repos to compare with. */
export type CourseProductionView = {
    readonly standard: CourseProductionStandardView | undefined
    readonly repos: ReadonlyArray<CourseProductionRepoView>
    readonly beyond: string
    readonly terms: ReadonlyArray<NarrationTerm>
}

/** The words of the repos to compare with. */
export type CourseProductionLabels = {
    readonly title: string
    readonly lead: string
    readonly standardTitle: string
    readonly soon: string
    /** The name of the standard repo's language folders. */
    readonly variantsLabel: string
    readonly stackLabel: string
    readonly libsLabel: string
    readonly commandLabel: string
    readonly reposTitle: string
    readonly reposNote: string
    readonly reposEmpty: string
    readonly beyondTitle: string
    readonly externalHint: string
    readonly copy: string
    readonly copied: string
    readonly copyFailed: string
}
