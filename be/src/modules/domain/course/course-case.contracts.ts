import type { CourseCaseKind, CourseRunStatus } from "./course-lab.contracts"

/** Failure details carried by a case result event. */
export interface CourseCaseFailureInput {
    /** Id of the invariant that broke, or null when the run named none. */
    readonly invariant: string | null
    /** Every invariant the run reported broken, in report order; undefined when the event carries no list. */
    readonly invariants?: ReadonlyArray<string> | undefined
    /** Message the run printed for the failure. */
    readonly message: string
    /** What the run expected to see, when it says; undefined otherwise. */
    readonly expected?: string | undefined
    /** What the run actually saw, when it says; undefined otherwise. */
    readonly actual?: string | undefined
}

/** One entry in the `upTo` list of a case result event. */
export interface CourseCaseUpToInput {
    /** Id of an earlier case that the same run covered. */
    readonly caseId: string
    /** How that earlier case ended in the run. */
    readonly status: CourseRunStatus
}

/** Named input contract for recording a `case.result` event. */
export interface CourseCaseResultInput {
    /** Event type tag, always the literal `case.result`. */
    readonly type: "case.result"
    /** Id of the lesson the case belongs to. */
    readonly lessonId: string
    /** Id of the case the run reports on. */
    readonly caseId: string
    /** Whether the case is happy or unhappy. */
    readonly kind: CourseCaseKind
    /** How the named case's run ended. */
    readonly status: CourseRunStatus
    /** When the run ran on the learner's machine, as an ISO 8601 string. */
    readonly ranAt: string
    /** How long the run took, in milliseconds. */
    readonly durationMs: number
    /** Commit the learner ran on, or null when git did not say. */
    readonly learnerCommit: string | null
    /** Chaos switches the run was executed under, keyed by switch id. */
    readonly chaos: Readonly<Record<string, string | number | boolean>>
    /** Earlier cases the same run also covered, in the order the lab lists them. */
    readonly upTo: Array<CourseCaseUpToInput>
    /** Failure details when the run broke; undefined when it passed. */
    readonly failed?: CourseCaseFailureInput | undefined
}

/** Named input contract for recording a `case.hint` event. */
export interface CourseCaseHintInput {
    /** Event type tag, always the literal `case.hint`. */
    readonly type: "case.hint"
    /** Id of the lesson the case belongs to. */
    readonly lessonId: string
    /** Id of the case whose hint level is opened. */
    readonly caseId: string
    /** Hint level opened, from 1 to 3. */
    readonly level: 1 | 2 | 3
    /** When the learner opened the level, as an ISO 8601 string. */
    readonly at: string
}

/** Named input contract for recording a `case.reset` event. */
export interface CourseCaseResetInput {
    /** Event type tag, always the literal `case.reset`. */
    readonly type: "case.reset"
    /** Id of the lesson the case belongs to. */
    readonly lessonId: string
    /** Id of the case the learner resets to its reference step. */
    readonly caseId: string
    /** Git branch the learner's work was stashed on before the reset. */
    readonly stashedBranch: string
    /** When the reset happened, as an ISO 8601 string. */
    readonly at: string
}

/** One event in a timeline trace upload. */
export interface CourseCaseTraceEventInput {
    /** Milliseconds after the first event of the scenario. */
    readonly atMs: number
    /** Service that logged the event, or a lab-side name such as `frontend`. */
    readonly service: string
    /** Event kind: a request, a response, a chaos injection or a database step. */
    readonly kind: "request" | "response" | "chaos" | "db"
    /** What happened, in the lab's own words. */
    readonly text: string
    /** Money of the step in dong, when the step has one. */
    readonly amount?: number | undefined
    /** HTTP status of the step, when a response came back. */
    readonly status?: number | undefined
    /** Set to true only on the event where the case's condition broke; undefined otherwise. */
    readonly failed?: true | undefined
}

/** Named input contract for recording a `case.trace` event. */
export interface CourseCaseTraceInput {
    /** Event type tag, always the literal `case.trace`. */
    readonly type: "case.trace"
    /** Id of the lesson the case belongs to. */
    readonly lessonId: string
    /** Id of the case whose red run is traced. */
    readonly caseId: string
    /** When the traced run ran, as an ISO 8601 string. */
    readonly ranAt: string
    /** Timeline events of the run, in time order. */
    readonly events: ReadonlyArray<CourseCaseTraceEventInput>
}
