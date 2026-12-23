/** How a reader got through a page or a case, drawn as the round status mark: read through, stumbled, lost the thread. */
export type CourseAuditVerdict = "easy" | "stumble" | "lost"

/** One verdict line: a page (or a case) of the lesson, how the reader got through it and why. */
export type CourseAuditVerdictView = {
    readonly id: string
    readonly title: string
    readonly verdict: CourseAuditVerdict
    readonly verdictLabel: string
    readonly note: string
}

/** One finding: the words of the page it quotes, why they trip the reader, the fix, what kind it is and where it stands. */
export type CourseAuditFindingView = {
    readonly id: string
    readonly quote: string
    readonly why: string
    readonly fix: string
    readonly kind: "lint" | "edit"
    readonly kindLabel: string
    readonly status: "open" | "fixed" | "deferred"
    readonly statusLabel: string
    readonly pageLabel: string
}

/** The findings of one page, under the page's name. */
export type CourseAuditFindingGroupView = {
    readonly id: string
    readonly title: string
    readonly findings: ReadonlyArray<CourseAuditFindingView>
}

/** One change the reference solution expects for a case to turn green: the file, the diff and what changes and why. */
export type CourseAuditExpectedView = {
    readonly id: string
    readonly file: string
    readonly language: string
    readonly diff: string
    readonly what: string
}

/** How much a case's fix moves the learner's thinking. */
export type CourseAuditImpact = "high" | "medium" | "low"

type CourseAuditCaseWarning = { readonly id: string; readonly title: string; readonly text: string }

/** One case of the lab as the audit reads it: its current text, the expected changes, what they do to the learner's thinking. */
export type CourseAuditCaseView = {
    readonly id: string
    readonly title: string
    readonly kindLabel: string
    readonly verdict: CourseAuditVerdictView
    readonly situation: string
    readonly question: string
    readonly conditions: ReadonlyArray<string>
    readonly hints: ReadonlyArray<string>
    readonly expected: ReadonlyArray<CourseAuditExpectedView>
    readonly learns: string
    readonly shift: string
    readonly interview: string
    readonly impact: CourseAuditImpact
    readonly impactLabel: string
    readonly warnings: ReadonlyArray<CourseAuditCaseWarning>
}

/** One row of the paths table at the top of the tab. */
export type CourseAuditPathView = {
    readonly id: string
    readonly number: number
    readonly title: string
    readonly kind: "happy" | "unhappy"
    readonly kindLabel: string
    readonly fault: string
    readonly proves: string
    readonly shift: string
    readonly impact: CourseAuditImpact
    readonly impactLabel: string
    readonly isMechanical: boolean
}

/** What the main column of the Audit tab draws. */
export type CourseAuditView = {
    readonly isAudited: boolean
    readonly paths: ReadonlyArray<CourseAuditPathView>
    readonly pages: ReadonlyArray<CourseAuditVerdictView>
    readonly cases: ReadonlyArray<CourseAuditCaseView>
    readonly top: ReadonlyArray<CourseAuditFindingView>
    readonly groups: ReadonlyArray<CourseAuditFindingGroupView>
}

type CourseAuditLabelsPaths = {
    readonly number: string
    readonly path: string
    readonly kind: string
    readonly fault: string
    readonly proves: string
    readonly shift: string
    readonly impact: string
    readonly mechanical: string
}

/** The words of the Audit tab. */
export type CourseAuditLabels = {
    readonly emptyTitle: string
    readonly emptyText: string
    readonly pathsTitle: string
    readonly paths: CourseAuditLabelsPaths
    readonly mechanicalMark: string
    readonly pagesTitle: string
    readonly casesTitle: string
    readonly questionLabel: string
    readonly conditionsLabel: string
    readonly hintsLabel: string
    readonly expectedTitle: string
    readonly expectedEmpty: string
    readonly learnsLabel: string
    readonly shiftLabel: string
    readonly interviewLabel: string
    /** The title of the one caution that lists what the cases warn of. */
    readonly warningsTitle: string
    readonly topTitle: string
    readonly allTitle: string
    readonly findingsEmpty: string
    /** The answer of a closed page of findings: how many it holds. */
    readonly findingsCount: (count: number) => string
    readonly whyLabel: string
    readonly fixLabel: string
}

/** One fact of the audit's card: its name and its value. */
export type CourseAuditFactView = {
    readonly id: string
    readonly label: string
    readonly value: string
}

/** What the rail of the Audit tab shows: the counts, the day it ran, the reader it played and what that reader must know first. */
export type CourseAuditRailView = {
    readonly title: string
    readonly facts: ReadonlyArray<CourseAuditFactView>
    readonly readerTitle: string
    readonly reader: string
    readonly prerequisitesTitle: string
    readonly prerequisites: ReadonlyArray<string>
}
