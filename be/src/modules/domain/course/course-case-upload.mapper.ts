import type { CaseEvent, CaseEventMutation } from "@modules/platform/relay-protocol"

/** Chaos key/value pair from GraphQL case result upload. */
export interface CourseCaseChaosRaw {
    /** Switch name as the GraphQL upload spells it, copied into the relay payload unchanged. */
    readonly key: string
    /** Switch setting as text; booleans and numbers arrive here already converted to strings. */
    readonly value: string
}

/** Prior case status summary from GraphQL case result upload. */
export interface CourseCaseUpToRaw {
    /** Id of an earlier case that the same run covered, as the lab names it. */
    readonly caseId: string
    /** How that earlier case ended in the run, as the upload sends it (green, red or error). */
    readonly status: string
}

/** Failure detail from GraphQL case result upload. */
export interface CourseCaseFailedRaw {
    /** Id of the single invariant the run broke, or null when the run named none. */
    readonly invariant?: string | null | undefined
    /** Every invariant the run reported broken, in report order; null or missing when the upload gives no list. */
    readonly invariants?: ReadonlyArray<string> | null | undefined
    /** Message the test run printed for the failure, passed through as written. */
    readonly message: string
    /** What the run expected to see; null or missing when the upload does not say. */
    readonly expected?: string | null | undefined
    /** What the run actually saw; null or missing when the upload does not say. */
    readonly actual?: string | null | undefined
}

/** Raw GraphQL input shape for a case result upload before null normalization. */
export interface CourseCaseResultRawInput {
    /** Id of this upload event; the ids of the stored case runs are derived from it, so a resend maps to the same ids. */
    readonly eventId: string
    /** Task id in the form `course:<course>/<lesson>`, checked against the lesson by `taskNamesLesson`. */
    readonly taskId: string
    /** Id of the lesson the reported case belongs to. */
    readonly lessonId: string
    /** Id of the case the learner's run reports on. */
    readonly caseId: string
    /** Whether that case is happy or unhappy, as the upload sends it. */
    readonly kind: string
    /** How the named case's run ended: green, red or error. */
    readonly status: string
    /** When the run ran on the learner's machine, as an ISO 8601 string. */
    readonly ranAt: string
    /** How long the run took, in milliseconds. */
    readonly durationMs: number
    /** Commit the learner ran on, or null or missing when git did not say. */
    readonly learnerCommit?: string | null | undefined
    /** Chaos switches the run was executed under, as key and value pairs. */
    readonly chaos: ReadonlyArray<CourseCaseChaosRaw>
    /** Earlier cases the same run also covered, each with the status it ended in. */
    readonly upTo: ReadonlyArray<CourseCaseUpToRaw>
    /** Failure details of the run; null or missing when the run passed. */
    readonly failed?: CourseCaseFailedRaw | null | undefined
}

/** Trace event entry from GraphQL case trace upload. */
export interface CourseCaseTraceEventRaw {
    /** Milliseconds after the first event of the scenario. */
    readonly atMs: number
    /** Service that logged the event, or a lab-side name such as `frontend`, `lab` or `check`. */
    readonly service: string
    /** Event kind as the upload sends it: request, response, chaos or db. */
    readonly kind: string
    /** What happened, in the lab's own words. */
    readonly text: string
    /** Money of the step in dong; null or missing when the step has none. */
    readonly amount?: number | null | undefined
    /** HTTP status of the step; null or missing when no response came back. */
    readonly status?: number | null | undefined
    /** Whether this step is where the case's condition broke; null or missing when it is not. */
    readonly failed?: boolean | null | undefined
}

/** Raw GraphQL input shape for a case trace upload before null normalization. */
export interface CourseCaseTraceRawInput {
    /** Id of this trace upload event, the basis of the stored event id. */
    readonly eventId: string
    /** Task id in the form `course:<course>/<lesson>`. */
    readonly taskId: string
    /** Id of the lesson the traced case belongs to. */
    readonly lessonId: string
    /** Id of the case whose red run the trace records. */
    readonly caseId: string
    /** When the traced run ran on the learner's machine, as an ISO 8601 string. */
    readonly ranAt: string
    /** Timeline events of the run, in time order. */
    readonly events: ReadonlyArray<CourseCaseTraceEventRaw>
}

/** Normalized relay protocol payload object. */
export interface CourseCaseProtocolInput {
    readonly [key: string]: unknown
}

/** Parameters for resetting a learner to a case's reference rung from a relay upload. */
export interface CourseCaseResetParams {
    /** Id of the learner whose work is reset to the case's reference step. */
    readonly learnerId: string
    /** Reset payload in the relay protocol's shape, stored as written. */
    readonly input: CourseCaseProtocolInput
}

/** Parameters for storing a learner's prediction for a case. */
export interface CourseCasePredictParams {
    /** Id of the learner making the prediction. */
    readonly learnerId: string
    /** Id of the lesson the case is in. */
    readonly lessonId: string
    /** Id of the case the prediction is for. */
    readonly caseId: string
    /** Id of the option the learner chose; null or missing when the learner skipped the question. */
    readonly optionId?: string | null | undefined
}

/** Parameters for uploading a validated relay case event. */
export interface CourseCaseUploadInput {
    /** Id of the learner the uploaded event belongs to. */
    readonly learnerId: string
    /** The relay mutation the event is stored under, as the relay protocol names it. */
    readonly mutation: CaseEventMutation
    /** Normalized relay payload of the upload. */
    readonly input: CourseCaseProtocolInput
}

/** Receipt returned after storing a relay case event. */
export interface CourseCaseUploadReceipt {
    /** Id of the uploaded event, echoed back so the caller can match the receipt to its upload. */
    readonly eventId: string
    /** True when the relay stored the event; false when that event id was already held. */
    readonly accepted: boolean
}

/** True when the task id of the upload (`course:<course>/<lesson>`) names the lesson the event is about. */
export const taskNamesLesson = (taskId: string, event: CaseEvent): boolean =>
    taskId.startsWith("course:") && taskId.endsWith(`/${event.lessonId}`)

/** Normalizes a GraphQL case result upload input to the relay protocol payload shape. */
export const toCaseResultInput = (input: CourseCaseResultRawInput): CourseCaseProtocolInput => ({
    eventId: input.eventId,
    taskId: input.taskId,
    lessonId: input.lessonId,
    caseId: input.caseId,
    kind: input.kind,
    status: input.status,
    ranAt: input.ranAt,
    durationMs: input.durationMs,
    learnerCommit: input.learnerCommit ?? null,
    chaos: input.chaos.map((each) => ({ key: each.key, value: each.value })),
    upTo: input.upTo.map((each) => ({ caseId: each.caseId, status: each.status })),
    ...(input.failed === null || input.failed === undefined
        ? {}
        : {
              failed: {
                  invariant: input.failed.invariant ?? null,
                  ...(input.failed.invariants == null ? {} : { invariants: input.failed.invariants }),
                  message: input.failed.message,
                  ...(input.failed.expected == null ? {} : { expected: input.failed.expected }),
                  ...(input.failed.actual == null ? {} : { actual: input.failed.actual }),
              },
          }),
})

/** Normalizes a GraphQL case trace upload input to the relay protocol payload shape. */
export const toCaseTraceInput = (input: CourseCaseTraceRawInput): CourseCaseProtocolInput => ({
    eventId: input.eventId,
    taskId: input.taskId,
    lessonId: input.lessonId,
    caseId: input.caseId,
    ranAt: input.ranAt,
    events: input.events.map((each) => ({
        atMs: each.atMs,
        service: each.service,
        kind: each.kind,
        text: each.text,
        ...(each.amount == null ? {} : { amount: each.amount }),
        ...(each.status == null ? {} : { status: each.status }),
        ...(each.failed === true ? { failed: true } : {}),
    })),
})
