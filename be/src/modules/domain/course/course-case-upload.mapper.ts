import type { CaseEvent, CaseEventMutation } from "@modules/platform/relay-protocol"

/** Chaos key/value pair from GraphQL case result upload. */
export interface CourseCaseChaosRaw {
    readonly key: string
    readonly value: string
}

/** Prior case status summary from GraphQL case result upload. */
export interface CourseCaseUpToRaw {
    readonly caseId: string
    readonly status: string
}

/** Failure detail from GraphQL case result upload. */
export interface CourseCaseFailedRaw {
    readonly invariant?: string | null | undefined
    readonly invariants?: ReadonlyArray<string> | null | undefined
    readonly message: string
    readonly expected?: string | null | undefined
    readonly actual?: string | null | undefined
}

/** Raw GraphQL input shape for a case result upload before null normalization. */
export interface CourseCaseResultRawInput {
    readonly eventId: string
    readonly taskId: string
    readonly lessonId: string
    readonly caseId: string
    readonly kind: string
    readonly status: string
    readonly ranAt: string
    readonly durationMs: number
    readonly learnerCommit?: string | null | undefined
    readonly chaos: ReadonlyArray<CourseCaseChaosRaw>
    readonly upTo: ReadonlyArray<CourseCaseUpToRaw>
    readonly failed?: CourseCaseFailedRaw | null | undefined
}

/** Trace event entry from GraphQL case trace upload. */
export interface CourseCaseTraceEventRaw {
    readonly atMs: number
    readonly service: string
    readonly kind: string
    readonly text: string
    readonly amount?: number | null | undefined
    readonly status?: number | null | undefined
    readonly failed?: boolean | null | undefined
}

/** Raw GraphQL input shape for a case trace upload before null normalization. */
export interface CourseCaseTraceRawInput {
    readonly eventId: string
    readonly taskId: string
    readonly lessonId: string
    readonly caseId: string
    readonly ranAt: string
    readonly events: ReadonlyArray<CourseCaseTraceEventRaw>
}

/** Normalized relay protocol payload object. */
export interface CourseCaseProtocolInput {
    readonly [key: string]: unknown
}

/** Parameters for resetting a learner to a case's reference rung from a relay upload. */
export interface CourseCaseResetParams {
    readonly learnerId: string
    readonly input: CourseCaseProtocolInput
}

/** Parameters for storing a learner's prediction for a case. */
export interface CourseCasePredictParams {
    readonly learnerId: string
    readonly lessonId: string
    readonly caseId: string
    readonly optionId?: string | null | undefined
}

/** Parameters for uploading a validated relay case event. */
export interface CourseCaseUploadInput {
    readonly learnerId: string
    readonly mutation: CaseEventMutation
    readonly input: CourseCaseProtocolInput
}

/** Receipt returned after storing a relay case event. */
export interface CourseCaseUploadReceipt {
    readonly eventId: string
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
