import type { COURSE_LAB_SCHEMA } from "./course-lab.contracts"
import type { CourseLabArchitecture } from "./course-lab-record-architecture.contracts"
import type { CourseLabAudit } from "./course-lab-record-audit.contracts"
import type { FlexTextValue, LabLocalizedText, LabRoleText } from "./course-lab-record-text.contracts"

/** How a production repository handles one unhappy case. */
export const PRODUCTION_SHOWS = ["yes", "engine", "partial", "no", "manual", "unknown"] as const

/** Whether a language folder of the standard reference exists today (`ready`) or is only announced (`soon`). */
export const REFERENCE_VARIANT_STATUSES = ["ready", "soon"] as const

/** Focus file and line numbers. */
export interface LabFocusRecord {
    /** Path of the source file the case directs the learner to read. */
    readonly file: string
    /** Line numbers in that file that the learner should look at. */
    readonly lines: ReadonlyArray<number>
    readonly [key: string]: unknown
}

/** Before half of a full before/after block. */
export interface LabBeforeBlock {
    /** Commands or actions the learner runs to reproduce the broken behaviour. */
    readonly steps: ReadonlyArray<string>
    /** What the broken run prints or returns. */
    readonly result: string
    /** The harm the broken behaviour causes to the system or its data. */
    readonly damage: string
    readonly [key: string]: unknown
}

/** After half of a full before/after block. */
export interface LabAfterBlock {
    /** Commands or actions the learner runs against the fixed code. */
    readonly steps: ReadonlyArray<string>
    /** What the fixed run prints or returns. */
    readonly result: string
    /** The benefit the fixed code gives over the broken version. */
    readonly gain: string
    readonly [key: string]: unknown
}

/** The full before and after of a case. */
export interface FullBeforeAfter {
    /** The broken run, with its steps, result and damage. */
    readonly before: LabBeforeBlock
    /** The fixed run, with its steps, result and gain. */
    readonly after: LabAfterBlock
    /** Short description of the change that turns the broken code into the fixed code; undefined when not written. */
    readonly fix?: string | undefined
    /** The single idea that the before and after contrast is meant to show. */
    readonly idea: string
    readonly [key: string]: unknown
}

/** Short damage block of a happy case. */
export interface LabAfterRunDamage {
    /** Harm the broken behaviour causes, shown after the learner runs the case. */
    readonly damage: string
    readonly [key: string]: unknown
}

/** The short after-run block of a happy case. */
export interface AfterRunBeforeAfter {
    /** The broken-run block with only its damage text. */
    readonly before: LabAfterRunDamage
    /** The single idea the short before-and-after contrast is meant to show. */
    readonly idea: string
    readonly [key: string]: unknown
}

/** One option in a prediction question. */
export interface CourseLabPredictOption {
    /** Short key, such as a letter, that the learner selects and that the answer field refers to. */
    readonly id: string
    /** Option wording, in Vietnamese and optionally English. */
    readonly text: FlexTextValue
    readonly [key: string]: unknown
}

/** A parsed prediction block. */
export interface CourseLabPredict {
    /** The question the learner must predict the outcome for. */
    readonly question: FlexTextValue
    /** Candidate answers the learner picks from. */
    readonly options: ReadonlyArray<CourseLabPredictOption>
    /** Id of the correct option in the options list. */
    readonly answer: string
    /** Explanation shown after the learner answers, giving the reason for the correct option. */
    readonly why: FlexTextValue
    readonly [key: string]: unknown
}

/** Happy case entry in a lab record. */
export interface CourseLabHappyCase {
    /** Stable identifier of this case, used to link hints, audits and references to it. */
    readonly id: string
    /** Title of the case, in Vietnamese and English. */
    readonly title: LabLocalizedText
    /** Chaos settings applied when the case runs, as a map from setting name to its value. */
    readonly chaos: Readonly<Record<string, string | number | boolean>>
    /** Rules that must still hold after the case runs, as plain statements. */
    readonly invariants: ReadonlyArray<string>
    /** Identifier of the reference implementation for this case; undefined when the case has none. */
    readonly ref?: string | undefined
    /** True when a reference implementation exists for this case, so the learner can compare against it. */
    readonly hasReference?: boolean | undefined
    /** Hints for the learner, revealed in order; undefined when none are written. */
    readonly hints?: ReadonlyArray<LabRoleText> | undefined
    /** Source file and lines the learner should concentrate on; undefined when no focus is set. */
    readonly focus?: LabFocusRecord | undefined
    /** Short text describing the real-world situation behind the case; undefined when not written. */
    readonly situation?: FlexTextValue | undefined
    /** Before and after contrast for the case, in its short form for happy cases; undefined when not written. */
    readonly beforeAfter?: FullBeforeAfter | AfterRunBeforeAfter | undefined
    /** Prediction question asked before the case runs; undefined when the case has none. */
    readonly predict?: CourseLabPredict | undefined
    readonly [key: string]: unknown
}

/** Recap entry for an unhappy case. */
export interface CourseLabRecap {
    /** What the learner did in the unhappy case, in Vietnamese and English. */
    readonly did: FlexTextValue
    /** What the learner gained from the unhappy case, in Vietnamese and English. */
    readonly gain: FlexTextValue
    /** English summary of the recap, shown in the English version of the lesson. */
    readonly en: string
    readonly [key: string]: unknown
}

/** Unhappy case entry in a lab record. */
export interface CourseLabUnhappyCase {
    /** Stable identifier of this case, used to link hints, audits and references to it. */
    readonly id: string
    /** Title of the case, in Vietnamese and English. */
    readonly title: LabLocalizedText
    /** Chaos settings that make the case fail, as a map from setting name to its value. */
    readonly chaos: Readonly<Record<string, string | number | boolean>>
    /** Rules the system must keep even while the failure happens, as plain statements. */
    readonly invariants: ReadonlyArray<string>
    /** The lesson the case teaches the learner, written as one statement. */
    readonly teaches: string
    /** Question put to the learner about the failure; undefined when the case asks none. */
    readonly question?: FlexTextValue | undefined
    /** Recap block shown after the learner works through the case; undefined when not written. */
    readonly recap?: CourseLabRecap | undefined
    /** Hints for the learner, revealed in order. */
    readonly hints: ReadonlyArray<LabRoleText>
    /** True when a reference implementation exists for this case. */
    readonly hasReference: boolean
    /** Identifier of the reference implementation; undefined when the case has none. */
    readonly ref?: string | undefined
    /** Source file and lines the learner should concentrate on; undefined when no focus is set. */
    readonly focus?: LabFocusRecord | undefined
    /** Short text describing the real-world situation behind the case; undefined when not written. */
    readonly situation?: FlexTextValue | undefined
    /** Full before and after contrast for the case; undefined when not written. */
    readonly beforeAfter?: FullBeforeAfter | undefined
    /** Prediction question asked before the case runs; undefined when the case has none. */
    readonly predict?: CourseLabPredict | undefined
    readonly [key: string]: unknown
}

/** Rung entry in a lab record. */
export interface CourseLabRung {
    /** Label of this step on the learning ladder. */
    readonly tag: string
    /** Body text of the rung shown to the learner. */
    readonly content: string
    readonly [key: string]: unknown
}

/** Service entry in a lab stack. */
export interface CourseLabServiceEntry {
    /** Name of the service in the lab stack, used to reference it from other entries. */
    readonly id: string
    /** Port number the service listens on inside the lab. */
    readonly port: number
    /** Name of the database the service uses; undefined when it has none. */
    readonly db?: string | undefined
    /** Ids of other services or dependencies this service connects to. */
    readonly uses: ReadonlyArray<string>
    /** Role of this service in the lab, in Vietnamese and optionally English. */
    readonly role: LabRoleText
    /** Icon name shown for the service; undefined when no icon is set. */
    readonly icon?: string | undefined
    readonly [key: string]: unknown
}

/** Chaos label entry in a lab record. */
export interface CourseLabChaosLabel {
    /** Key of the chaos setting this label describes. */
    readonly id: string
    /** Localized display text for the chaos setting. */
    readonly label: LabLocalizedText
    readonly [key: string]: unknown
}

/** Backing dependency entry in a lab stack. */
export interface CourseLabDepEntry {
    /** Name of the backing dependency in the lab stack. */
    readonly id: string
    /** Container image the dependency runs from. */
    readonly image: string
    /** Role this dependency plays in the lab. */
    readonly role: LabRoleText
    /** Icon name shown for the dependency; undefined when no icon is set. */
    readonly icon?: string | undefined
    readonly [key: string]: unknown
}

/** Production repository file link. */
export interface CourseLabProductionFile {
    /** Path of the file inside the production repository. */
    readonly path: string
    /** Web link to that file in the production repository. */
    readonly url: string
    readonly [key: string]: unknown
}

/** Production repository comparison entry. */
export interface CourseLabProductionRepo {
    /** Name or address of the production repository being compared. */
    readonly repo: string
    /** Programming language of the production repository. */
    readonly lang: string
    /** Date or marker of when the repository was last checked; undefined when never checked. */
    readonly checked?: string | undefined
    /** Production files linked as examples for the lesson. */
    readonly files: ReadonlyArray<CourseLabProductionFile>
    /** Map from case id to how the production repository handles that case. */
    readonly shows: Readonly<Record<string, (typeof PRODUCTION_SHOWS)[number]>>
    /** Explanation of what the comparison shows, in Vietnamese and English. */
    readonly note: FlexTextValue
    readonly [key: string]: unknown
}

/** Reference variant entry. */
export interface CourseLabReferenceVariant {
    /** Language code of this reference variant. */
    readonly lang: string
    /** Human-readable name of the variant. */
    readonly label: string
    /** Whether the variant is ready for learners or only announced. */
    readonly status: (typeof REFERENCE_VARIANT_STATUSES)[number]
    /** Folder in the reference repository that holds this variant. */
    readonly folder: string
    readonly [key: string]: unknown
}

/** Reference repository entry. */
export interface CourseLabReference {
    /** Name or address of the reference repository. */
    readonly repo: string
    /** Commit hash of the reference repository the lesson was checked against. */
    readonly commit: string
    /** Main language of the reference repository. */
    readonly lang: string
    /** Web link to the reference repository. */
    readonly url: string
    /** Date or marker of when the reference was last checked. */
    readonly checked: string
    /** Shell command the learner runs to start the reference. */
    readonly command: string
    /** Explanation of the reference, in Vietnamese and English. */
    readonly note: LabLocalizedText
    /** Language variants of the reference, each with its own folder. */
    readonly variants: ReadonlyArray<CourseLabReferenceVariant>
    /** Technologies the reference uses, as a list of names. */
    readonly stack: ReadonlyArray<string>
    /** Libraries the reference depends on. */
    readonly libs: ReadonlyArray<string>
    readonly [key: string]: unknown
}

/** Hook block in a lab record. */
export interface CourseLabHook {
    /** Title of the hook scene; undefined when no title is set. */
    readonly title?: FlexTextValue | undefined
    /** When the hook happens in the lesson; undefined when not given. */
    readonly when?: FlexTextValue | undefined
    /** Who asks the question in the hook scene, with a localized name; undefined when no asker is set. */
    readonly asker?: LabLocalizedText | undefined
    /** Description of the scene that opens the lesson. */
    readonly scene: FlexTextValue
    /** Question the hook puts to the learner. */
    readonly question: FlexTextValue
    /** Description of the point where the learner gets stuck. */
    readonly stuck: FlexTextValue
    /** Objection the learner raises in the hook; undefined when none is raised. */
    readonly pushback?: FlexTextValue | undefined
    /** What the lesson promises the learner will be able to do after the hook. */
    readonly promise: FlexTextValue
    readonly [key: string]: unknown
}

/** Outcome entry in a lab record. */
export interface CourseLabOutcome {
    /** Capability the learner can show by the end of the lesson. */
    readonly can: FlexTextValue
    /** Id of the case that proves this outcome; undefined when no case is linked. */
    readonly case?: string | undefined
    readonly [key: string]: unknown
}

/** Recall block in a lab record. */
export interface CourseLabRecall {
    /** Heading of the recall section. */
    readonly title: FlexTextValue
    /** Paragraphs of the recall section, in order. */
    readonly paragraphs: ReadonlyArray<FlexTextValue>
    readonly [key: string]: unknown
}

/** Term note entry in a lab record. */
export interface CourseLabTermNote {
    /** Vietnamese explanation of the term. */
    readonly vi: string
    /** English explanation of the term; undefined when not translated. */
    readonly en?: string | undefined
    /** True when the term should appear only in the named-terms view; undefined keeps it in every view. */
    readonly named?: boolean | undefined
    readonly [key: string]: unknown
}

/** Closing block in a lab record. */
export interface CourseLabClosing {
    /** Text pointing the learner to what comes after this lesson. */
    readonly beyond: FlexTextValue
    /** Answer text that closes the lesson's central question. */
    readonly answer: FlexTextValue
    readonly [key: string]: unknown
}

/** Allowed term entry in a lab record. */
export interface CourseLabAllowedTerm {
    /** Identifier of the allowed term. */
    readonly id: string
    /** Word or phrase the learner may use in the lab. */
    readonly term: string
    readonly [key: string]: unknown
}

/** Stack config in a lab record. */
export interface CourseLabStack {
    /** Programming language the lab is written in. */
    readonly language: string
    /** Runtime that executes the lab code. */
    readonly runtime: string
    /** Command or framework used to run the lab tests. */
    readonly test: string
    /** Host or platform the lab runs on; undefined when not set. */
    readonly host?: string | undefined
    /** Services the lab runs as part of its stack. */
    readonly services: ReadonlyArray<CourseLabServiceEntry>
    /** Backing dependencies the lab starts alongside its services. */
    readonly deps: ReadonlyArray<CourseLabDepEntry>
    readonly [key: string]: unknown
}

/** Grader matrix in a lab record. */
export interface CourseLabGraderMatrix {
    /** Steps the grader checks the learner's run against. */
    readonly steps: ReadonlyArray<string>
    /** Faults the grader checks for. */
    readonly faults: ReadonlyArray<string>
    readonly [key: string]: unknown
}

/** Grader config in a lab record. */
export interface CourseLabGrader {
    /** Steps and faults the grader checks. */
    readonly matrix: CourseLabGraderMatrix
    readonly [key: string]: unknown
}

/** Framework mapping pair. */
export interface CourseLabFrameworkMapping {
    /** Term or concept in the source framework. */
    readonly from: string
    /** Matching term or concept in the target framework. */
    readonly to: string
    readonly [key: string]: unknown
}

/** NestJS framework mapping block. */
export interface CourseLabNestjsFramework {
    /** Mappings from generic concepts to NestJS terms. */
    readonly map: ReadonlyArray<CourseLabFrameworkMapping>
    readonly [key: string]: unknown
}

/** Framework section in a lab record. */
export interface CourseLabFramework {
    /** NestJS framework mapping for the lab. */
    readonly nestjs: CourseLabNestjsFramework
    readonly [key: string]: unknown
}

/** One lab record, validated. */
export interface CourseLabRecord {
    /** Schema version tag the record was written against; undefined when not set. */
    readonly schema?: typeof COURSE_LAB_SCHEMA | undefined
    /** Identifier of the lesson this lab belongs to. */
    readonly lessonId: string
    /** Name of the lab. */
    readonly lab: string
    /** Core concept the lab teaches. */
    readonly concept: string
    /** Lessons or concepts the learner must finish before this lab. */
    readonly requires: ReadonlyArray<string>
    /** Terms the learner may use in the lab. */
    readonly allowedTerms: ReadonlyArray<CourseLabAllowedTerm>
    /** Technology stack the lab runs on. */
    readonly stack: CourseLabStack
    /** Path of the main file the learner edits. */
    readonly learnerFile: string
    /** Rules the lab must keep, keyed by rule id, with localized text. */
    readonly invariants: Readonly<Record<string, LabLocalizedText>>
    /** Happy-path cases of the lab. */
    readonly happy: ReadonlyArray<CourseLabHappyCase>
    /** Unhappy-path cases of the lab. */
    readonly unhappy: ReadonlyArray<CourseLabUnhappyCase>
    /** Grader that checks the learner's work. */
    readonly grader: CourseLabGrader
    /** Framework mapping for the lab; undefined when none. */
    readonly framework?: CourseLabFramework | undefined
    /** Opening hook block of the lab; undefined when none. */
    readonly hook?: CourseLabHook | undefined
    /** Glossary of terms used in the lab, keyed by term; undefined when none. */
    readonly terms?: Readonly<Record<string, CourseLabTermNote>> | undefined
    /** Outcomes the learner can show after the lab; undefined when none. */
    readonly outcomes?: ReadonlyArray<CourseLabOutcome> | undefined
    /** Recall section shown at the end of the lab; undefined when none. */
    readonly recall?: CourseLabRecall | undefined
    /** Closing section of the lab; undefined when none. */
    readonly closing?: CourseLabClosing | undefined
    /** Comparisons with production repositories; undefined when none. */
    readonly production?: ReadonlyArray<CourseLabProductionRepo> | undefined
    /** Reference repository for the lab; undefined when none. */
    readonly reference?: CourseLabReference | undefined
    /** Audit of the lab's pages and cases; undefined when not audited. */
    readonly audit?: CourseLabAudit | undefined
    /** Chaos labels for the lab's failure settings; undefined when none. */
    readonly chaos?: ReadonlyArray<CourseLabChaosLabel> | undefined
    /** Architecture section of the lab; undefined when none. */
    readonly architecture?: CourseLabArchitecture | undefined
    /** Ladder of learning rungs for the lab; undefined when none. */
    readonly rungs?: ReadonlyArray<CourseLabRung> | undefined
    readonly [key: string]: unknown
}
