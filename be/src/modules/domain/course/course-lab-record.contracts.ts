import type { COURSE_LAB_SCHEMA } from "./course-lab.contracts"

/** How a production repository handles one unhappy case. */
export const PRODUCTION_SHOWS = ["yes", "engine", "partial", "no", "manual", "unknown"] as const

/** Whether a language folder of the standard reference exists today (`ready`) or is only announced (`soon`). */
export const REFERENCE_VARIANT_STATUSES = ["ready", "soon"] as const

/** The pages of a lesson an audit judges, in the order the learner meets them. */
export const AUDIT_PAGES = ["intro", "setup", "architecture", "happy", "unhappy", "pattern", "submit"] as const

/** How a reader got through a page or a case. */
export const AUDIT_VERDICTS = ["de", "vap", "mat-dau"] as const

/** What a finding is: `lint` or editor judgement (`bien-tap`). */
export const AUDIT_FINDING_KINDS = ["lint", "bien-tap"] as const

/** Where a finding stands: `open`, `fixed`, or `deferred`. */
export const AUDIT_FINDING_STATUSES = ["open", "fixed", "deferred"] as const

/** How much a case's fix moves the learner's thinking. */
export const AUDIT_IMPACTS = ["high", "medium", "low"] as const

/** Normalized bilingual text (Vietnamese required, English optional). */
export interface FlexTextValue {
    readonly vi: string
    readonly en?: string | undefined
}

/** Required bilingual text. */
export interface LabLocalizedText {
    readonly vi: string
    readonly en: string
    readonly [key: string]: unknown
}

/** Role text with optional English. */
export interface LabRoleText {
    readonly vi: string
    readonly en?: string | undefined
    readonly [key: string]: unknown
}

/** Focus file and line numbers. */
export interface LabFocusRecord {
    readonly file: string
    readonly lines: ReadonlyArray<number>
    readonly [key: string]: unknown
}

/** Before half of a full before/after block. */
export interface LabBeforeBlock {
    readonly steps: ReadonlyArray<string>
    readonly result: string
    readonly damage: string
    readonly [key: string]: unknown
}

/** After half of a full before/after block. */
export interface LabAfterBlock {
    readonly steps: ReadonlyArray<string>
    readonly result: string
    readonly gain: string
    readonly [key: string]: unknown
}

/** The full before and after of a case. */
export interface FullBeforeAfter {
    readonly before: LabBeforeBlock
    readonly after: LabAfterBlock
    readonly fix?: string | undefined
    readonly idea: string
    readonly [key: string]: unknown
}

/** Short damage block of a happy case. */
export interface LabAfterRunDamage {
    readonly damage: string
    readonly [key: string]: unknown
}

/** The short after-run block of a happy case. */
export interface AfterRunBeforeAfter {
    readonly before: LabAfterRunDamage
    readonly idea: string
    readonly [key: string]: unknown
}

/** One option in a prediction question. */
export interface CourseLabPredictOption {
    readonly id: string
    readonly text: FlexTextValue
    readonly [key: string]: unknown
}

/** A parsed prediction block. */
export interface CourseLabPredict {
    readonly question: FlexTextValue
    readonly options: ReadonlyArray<CourseLabPredictOption>
    readonly answer: string
    readonly why: FlexTextValue
    readonly [key: string]: unknown
}

/** Happy case entry in a lab record. */
export interface CourseLabHappyCase {
    readonly id: string
    readonly title: LabLocalizedText
    readonly chaos: Readonly<Record<string, string | number | boolean>>
    readonly invariants: ReadonlyArray<string>
    readonly ref?: string | undefined
    readonly hasReference?: boolean | undefined
    readonly hints?: ReadonlyArray<LabRoleText> | undefined
    readonly focus?: LabFocusRecord | undefined
    readonly situation?: FlexTextValue | undefined
    readonly beforeAfter?: FullBeforeAfter | AfterRunBeforeAfter | undefined
    readonly predict?: CourseLabPredict | undefined
    readonly [key: string]: unknown
}

/** Recap entry for an unhappy case. */
export interface CourseLabRecap {
    readonly did: FlexTextValue
    readonly gain: FlexTextValue
    readonly en: string
    readonly [key: string]: unknown
}

/** Unhappy case entry in a lab record. */
export interface CourseLabUnhappyCase {
    readonly id: string
    readonly title: LabLocalizedText
    readonly chaos: Readonly<Record<string, string | number | boolean>>
    readonly invariants: ReadonlyArray<string>
    readonly teaches: string
    readonly question?: FlexTextValue | undefined
    readonly recap?: CourseLabRecap | undefined
    readonly hints: ReadonlyArray<LabRoleText>
    readonly hasReference: boolean
    readonly ref?: string | undefined
    readonly focus?: LabFocusRecord | undefined
    readonly situation?: FlexTextValue | undefined
    readonly beforeAfter?: FullBeforeAfter | undefined
    readonly predict?: CourseLabPredict | undefined
    readonly [key: string]: unknown
}

/** Rung entry in a lab record. */
export interface CourseLabRung {
    readonly tag: string
    readonly content: string
    readonly [key: string]: unknown
}

/** Service entry in a lab stack. */
export interface CourseLabServiceEntry {
    readonly id: string
    readonly port: number
    readonly db?: string | undefined
    readonly uses: ReadonlyArray<string>
    readonly role: LabRoleText
    readonly icon?: string | undefined
    readonly [key: string]: unknown
}

/** Chaos label entry in a lab record. */
export interface CourseLabChaosLabel {
    readonly id: string
    readonly label: LabLocalizedText
    readonly [key: string]: unknown
}

/** Backing dependency entry in a lab stack. */
export interface CourseLabDepEntry {
    readonly id: string
    readonly image: string
    readonly role: LabRoleText
    readonly icon?: string | undefined
    readonly [key: string]: unknown
}

/** Production repository file link. */
export interface CourseLabProductionFile {
    readonly path: string
    readonly url: string
    readonly [key: string]: unknown
}

/** Production repository comparison entry. */
export interface CourseLabProductionRepo {
    readonly repo: string
    readonly lang: string
    readonly checked?: string | undefined
    readonly files: ReadonlyArray<CourseLabProductionFile>
    readonly shows: Readonly<Record<string, (typeof PRODUCTION_SHOWS)[number]>>
    readonly note: FlexTextValue
    readonly [key: string]: unknown
}

/** Reference variant entry. */
export interface CourseLabReferenceVariant {
    readonly lang: string
    readonly label: string
    readonly status: (typeof REFERENCE_VARIANT_STATUSES)[number]
    readonly folder: string
    readonly [key: string]: unknown
}

/** Reference repository entry. */
export interface CourseLabReference {
    readonly repo: string
    readonly commit: string
    readonly lang: string
    readonly url: string
    readonly checked: string
    readonly command: string
    readonly note: LabLocalizedText
    readonly variants: ReadonlyArray<CourseLabReferenceVariant>
    readonly stack: ReadonlyArray<string>
    readonly libs: ReadonlyArray<string>
    readonly [key: string]: unknown
}

/** Audit case now block. */
export interface CourseLabAuditCaseNow {
    readonly situation?: string | undefined
    readonly question?: string | undefined
    readonly conditions?: ReadonlyArray<string> | undefined
    readonly hints?: ReadonlyArray<string> | undefined
    readonly [key: string]: unknown
}

/** Audit case expected change entry. */
export interface CourseLabAuditExpected {
    readonly file: string
    readonly diff: string
    readonly what: string
    readonly [key: string]: unknown
}

/** Audit case thinking block. */
export interface CourseLabAuditThinking {
    readonly learns: string
    readonly shift: string
    readonly interview: string
    readonly impact: (typeof AUDIT_IMPACTS)[number]
    readonly mechanical: boolean
    readonly mechanicalWhy?: string | undefined
    readonly [key: string]: unknown
}

/** Audit case entry. */
export interface CourseLabAuditCase {
    readonly id: string
    readonly kind: "happy" | "unhappy"
    readonly title: string
    readonly now: CourseLabAuditCaseNow
    readonly expected?: ReadonlyArray<CourseLabAuditExpected> | undefined
    readonly thinking: CourseLabAuditThinking
    readonly guess?: string | undefined
    readonly verdict: (typeof AUDIT_VERDICTS)[number]
    readonly note: string
    readonly [key: string]: unknown
}

/** Audit page verdict entry. */
export interface CourseLabAuditPage {
    readonly page: (typeof AUDIT_PAGES)[number]
    readonly verdict: (typeof AUDIT_VERDICTS)[number]
    readonly note: string
    readonly [key: string]: unknown
}

/** Audit finding entry. */
export interface CourseLabAuditFinding {
    readonly id: string
    readonly page: (typeof AUDIT_PAGES)[number]
    readonly kind: (typeof AUDIT_FINDING_KINDS)[number]
    readonly quote: string
    readonly why: string
    readonly fix: string
    readonly rank?: number | undefined
    readonly status?: (typeof AUDIT_FINDING_STATUSES)[number] | undefined
    readonly [key: string]: unknown
}

/** A parsed audit block. */
export interface CourseLabAudit {
    readonly checked: string
    readonly reader: string
    readonly prerequisites?: ReadonlyArray<string> | undefined
    readonly pages: ReadonlyArray<CourseLabAuditPage>
    readonly findings: ReadonlyArray<CourseLabAuditFinding>
    readonly cases?: ReadonlyArray<CourseLabAuditCase> | undefined
    readonly [key: string]: unknown
}

/** Hook block in a lab record. */
export interface CourseLabHook {
    readonly title?: FlexTextValue | undefined
    readonly when?: FlexTextValue | undefined
    readonly asker?: LabLocalizedText | undefined
    readonly scene: FlexTextValue
    readonly question: FlexTextValue
    readonly stuck: FlexTextValue
    readonly pushback?: FlexTextValue | undefined
    readonly promise: FlexTextValue
    readonly [key: string]: unknown
}

/** Outcome entry in a lab record. */
export interface CourseLabOutcome {
    readonly can: FlexTextValue
    readonly case?: string | undefined
    readonly [key: string]: unknown
}

/** Recall block in a lab record. */
export interface CourseLabRecall {
    readonly title: FlexTextValue
    readonly paragraphs: ReadonlyArray<FlexTextValue>
    readonly [key: string]: unknown
}

/** Term note entry in a lab record. */
export interface CourseLabTermNote {
    readonly vi: string
    readonly en?: string | undefined
    readonly named?: boolean | undefined
    readonly [key: string]: unknown
}

/** Closing block in a lab record. */
export interface CourseLabClosing {
    readonly beyond: FlexTextValue
    readonly answer: FlexTextValue
    readonly [key: string]: unknown
}

/** Endpoint pair in architecture requests. */
export interface CourseLabEndpoint {
    readonly method: string
    readonly path: string
    readonly [key: string]: unknown
}

/** Request step in architecture. */
export interface CourseLabArchitectureRequest {
    readonly n: number
    readonly from: string
    readonly to: string
    readonly method: string
    readonly path: string
    readonly does: FlexTextValue
    readonly undo?: CourseLabEndpoint | null | undefined
    readonly [key: string]: unknown
}

/** Line excerpt range in architecture. */
export interface CourseLabExcerpt {
    readonly from: number
    readonly to: number
    readonly [key: string]: unknown
}

/** Line mark in architecture. */
export interface CourseLabMark {
    readonly line: number
    readonly request: number
    readonly [key: string]: unknown
}

/** Learner file entry in architecture. */
export interface CourseLabLearnerFile {
    readonly path: string
    readonly role: FlexTextValue
    readonly excerpt?: CourseLabExcerpt | undefined
    readonly marks?: ReadonlyArray<CourseLabMark> | undefined
    readonly [key: string]: unknown
}

/** Architecture flow step. */
export interface CourseLabArchitectureFlowStep {
    readonly vi: string
    readonly en?: string | undefined
    readonly icon: string
    readonly [key: string]: unknown
}

/** Architecture learner section. */
export interface CourseLabArchitectureLearner {
    readonly now?: FlexTextValue | undefined
    readonly excerpt: CourseLabExcerpt
    readonly marks: ReadonlyArray<CourseLabMark>
    readonly files?: ReadonlyArray<CourseLabLearnerFile> | undefined
    readonly [key: string]: unknown
}

/** Architecture block in a lab record. */
export interface CourseLabArchitecture {
    readonly flow: ReadonlyArray<CourseLabArchitectureFlowStep>
    readonly requests: ReadonlyArray<CourseLabArchitectureRequest>
    readonly tables: Readonly<Record<string, ReadonlyArray<string>>>
    readonly why: FlexTextValue
    readonly learner: CourseLabArchitectureLearner
    readonly [key: string]: unknown
}

/** Allowed term entry in a lab record. */
export interface CourseLabAllowedTerm {
    readonly id: string
    readonly term: string
    readonly [key: string]: unknown
}

/** Stack config in a lab record. */
export interface CourseLabStack {
    readonly language: string
    readonly runtime: string
    readonly test: string
    readonly host?: string | undefined
    readonly services: ReadonlyArray<CourseLabServiceEntry>
    readonly deps: ReadonlyArray<CourseLabDepEntry>
    readonly [key: string]: unknown
}

/** Grader matrix in a lab record. */
export interface CourseLabGraderMatrix {
    readonly steps: ReadonlyArray<string>
    readonly faults: ReadonlyArray<string>
    readonly [key: string]: unknown
}

/** Grader config in a lab record. */
export interface CourseLabGrader {
    readonly matrix: CourseLabGraderMatrix
    readonly [key: string]: unknown
}

/** Framework mapping pair. */
export interface CourseLabFrameworkMapping {
    readonly from: string
    readonly to: string
    readonly [key: string]: unknown
}

/** NestJS framework mapping block. */
export interface CourseLabNestjsFramework {
    readonly map: ReadonlyArray<CourseLabFrameworkMapping>
    readonly [key: string]: unknown
}

/** Framework section in a lab record. */
export interface CourseLabFramework {
    readonly nestjs: CourseLabNestjsFramework
    readonly [key: string]: unknown
}

/** One lab record, validated. */
export interface CourseLabRecord {
    readonly schema?: typeof COURSE_LAB_SCHEMA | undefined
    readonly lessonId: string
    readonly lab: string
    readonly concept: string
    readonly requires: ReadonlyArray<string>
    readonly allowedTerms: ReadonlyArray<CourseLabAllowedTerm>
    readonly stack: CourseLabStack
    readonly learnerFile: string
    readonly invariants: Readonly<Record<string, LabLocalizedText>>
    readonly happy: ReadonlyArray<CourseLabHappyCase>
    readonly unhappy: ReadonlyArray<CourseLabUnhappyCase>
    readonly grader: CourseLabGrader
    readonly framework?: CourseLabFramework | undefined
    readonly hook?: CourseLabHook | undefined
    readonly terms?: Readonly<Record<string, CourseLabTermNote>> | undefined
    readonly outcomes?: ReadonlyArray<CourseLabOutcome> | undefined
    readonly recall?: CourseLabRecall | undefined
    readonly closing?: CourseLabClosing | undefined
    readonly production?: ReadonlyArray<CourseLabProductionRepo> | undefined
    readonly reference?: CourseLabReference | undefined
    readonly audit?: CourseLabAudit | undefined
    readonly chaos?: ReadonlyArray<CourseLabChaosLabel> | undefined
    readonly architecture?: CourseLabArchitecture | undefined
    readonly rungs?: ReadonlyArray<CourseLabRung> | undefined
    readonly [key: string]: unknown
}
