import type { InlineStatusState } from "@starci/grammar/common"
import type { ConceptCardView } from "../ConceptDrawer/types"

/** What the AI teacher says about one criterion of the code read. */
export type RubricVerdict = "met" | "partial" | "missing"

/** One row of the code-read rubric: the criterion in words and its verdict. The words come from the door that owns the rubric (the evidence rules). */
export type CodeReadRubricRow = {
    readonly id: string
    readonly text: string
    readonly verdict: RubricVerdict
}

/** The CV line a concept earns once it is proved, with the evidence it stands on. */
export type CvPreviewView = {
    readonly text: string
    /** True once the concept is proved; false while the line is only what it would say. */
    readonly isProved: boolean
    readonly evidence: string
}

/** One line of the probe log of a concept: the probe, its verdict and what it saw, already in words. */
export type ConceptProbeLine = {
    readonly id: string
    readonly passed: boolean
    readonly text: string
}

/** The latest signed CI run of the project, already in words. */
export type CiRunView = {
    readonly run: string
    readonly commit: string
    readonly verdictLabel: string
    readonly verdictState: InlineStatusState
    readonly when: string
}

/** The evidence page of one concept as it is drawn. */
export type ProjectConceptView = {
    readonly concept: ConceptCardView
    readonly projectName: string
    readonly milestoneTitle: string
    readonly deployedUrl: string
    /** The endpoint the probe calls; empty when none is stored or the concept needs no probe. */
    readonly endpoint: string
    /** The log of the latest probe run, one line per result of this concept, with the opening line; empty when no probe ran. */
    readonly probeLines: ReadonlyArray<ConceptProbeLine>
    readonly ci: CiRunView | undefined
    /** Empty until the AI teacher has read the code. */
    readonly rubric: ReadonlyArray<CodeReadRubricRow>
    readonly cv: CvPreviewView | undefined
    /** The name of the CV row: the line once it is verified, until then the line the evidence will give. */
    readonly cvTitle: string
    /** What each folded row of the page answers while closed. */
    readonly summaries: ConceptSummaries
}

/** The one-line answers of the folded rows, already in words. */
export type ConceptSummaries = {
    readonly probe: string
    readonly ci: string
    readonly rubric: string
    readonly cv: string
}

/** The editor open over the concept page: where the code lives, or the excerpt the AI teacher reads. */
export type ConceptEditor = "pointer" | "explain"

/** The fixed words of the concept evidence page. */
export type ProjectConceptLabels = {
    readonly crumbTrail: string
    readonly crumbRoot: string
    readonly crumbRootHref: string
    readonly projectHref: string
    readonly milestoneHref: string
    readonly notFound: string
    readonly notFoundText: string
    /** The page title while the concept is not on its milestone: what was asked for, never a step of the trail. */
    readonly fallbackTitle: string
    readonly back: string
    readonly slotsTitle: string
    readonly detailsLabel: string
    readonly where: string
    readonly change: string
    readonly openLesson: string
    readonly explainOpen: string
    readonly close: string
    readonly cancel: string
    readonly probeTitle: string
    readonly probeEmpty: string
    readonly probeRun: string
    readonly probeRunning: string
    readonly probeNoDeploy: string
    readonly ciTitle: string
    readonly ciEmpty: string
    readonly ciRun: string
    readonly ciCommit: string
    readonly ciVerdict: string
    readonly ciWhen: string
    readonly rubricTitle: string
    readonly rubricEmpty: string
    readonly verdict: Readonly<Record<RubricVerdict, string>>
    readonly cvEmpty: string
    readonly cvVerified: string
    readonly cvPreview: string
    readonly cvNote: string
    readonly askClaude: string
    readonly askClaudeHref: string
    readonly lesson: string
    readonly questionLabel: string
    readonly pointerTitle: string
    readonly location: string
    readonly locationHint: string
    readonly endpoint: string
    readonly endpointHint: string
    readonly sampleBody: string
    readonly sampleBodyHint: string
    readonly savePointer: string
    readonly savingPointer: string
    readonly explainTitle: string
    readonly explainText: string
    readonly excerpt: string
    readonly explanation: string
    readonly explain: string
    readonly explaining: string
    readonly comingSoon: string
}
