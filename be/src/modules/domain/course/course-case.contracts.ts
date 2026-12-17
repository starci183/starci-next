import type { CourseCaseKind, CourseRunStatus } from "./course-lab.contracts"

/** Failure details carried by a case result event. */
export interface CourseCaseFailureInput {
    readonly invariant: string | null
    readonly invariants?: ReadonlyArray<string> | undefined
    readonly message: string
    readonly expected?: string | undefined
    readonly actual?: string | undefined
}

/** One entry in the `upTo` list of a case result event. */
export interface CourseCaseUpToInput {
    readonly caseId: string
    readonly status: CourseRunStatus
}

/** Named input contract for recording a `case.result` event. */
export interface CourseCaseResultInput {
    readonly type: "case.result"
    readonly lessonId: string
    readonly caseId: string
    readonly kind: CourseCaseKind
    readonly status: CourseRunStatus
    readonly ranAt: string
    readonly durationMs: number
    readonly learnerCommit: string | null
    readonly chaos: Readonly<Record<string, string | number | boolean>>
    readonly upTo: Array<CourseCaseUpToInput>
    readonly failed?: CourseCaseFailureInput | undefined
}

/** Named input contract for recording a `case.hint` event. */
export interface CourseCaseHintInput {
    readonly type: "case.hint"
    readonly lessonId: string
    readonly caseId: string
    readonly level: 1 | 2 | 3
    readonly at: string
}

/** Named input contract for recording a `case.reset` event. */
export interface CourseCaseResetInput {
    readonly type: "case.reset"
    readonly lessonId: string
    readonly caseId: string
    readonly stashedBranch: string
    readonly at: string
}

/** One event in a timeline trace upload. */
export interface CourseCaseTraceEventInput {
    readonly atMs: number
    readonly service: string
    readonly kind: "request" | "response" | "chaos" | "db"
    readonly text: string
    readonly amount?: number | undefined
    readonly status?: number | undefined
    readonly failed?: true | undefined
}

/** Named input contract for recording a `case.trace` event. */
export interface CourseCaseTraceInput {
    readonly type: "case.trace"
    readonly lessonId: string
    readonly caseId: string
    readonly ranAt: string
    readonly events: ReadonlyArray<CourseCaseTraceEventInput>
}
