import { z } from "zod"
import {
    CASE_INVARIANTS_MAX,
    CASE_KINDS,
    CASE_MESSAGE_MAX,
    CASE_STASH_BRANCH_PREFIX,
    CASE_STATUSES,
    CASE_VALUE_MAX,
    TRACE_EVENTS_MAX,
    TRACE_KINDS,
    TRACE_TEXT_MAX,
    isChaosMap,
    type CaseKind,
    type CaseStatus,
    type TraceKind,
} from "./lab-case.contracts"

/**
 * The lab case events of the relay protocol: what the learner's relay reports about the ladder cases of a lab@2 lab, shared by both
 * ends so they can never drift.
 */

const SLUG = z.string().max(64).regex(/^[a-z0-9][a-z0-9-]{0,63}$/u)
const INSTANT = z.string().max(40).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/u)

/** Why a case failed: the invariant that broke and the assertion's words. */
export interface CaseFailure {
    readonly invariant: string | null
    readonly invariants?: Array<string> | undefined
    readonly message: string
    readonly expected?: string | undefined
    readonly actual?: string | undefined
}

/** One covered case entry inside a `case.result` event. */
export interface CaseUpToEntry {
    readonly caseId: string
    readonly status: CaseStatus
}

/** A `case.result` event. */
export interface CaseResultEvent {
    readonly type: "case.result"
    readonly lessonId: string
    readonly caseId: string
    readonly kind: CaseKind
    readonly status: CaseStatus
    readonly ranAt: string
    readonly durationMs: number
    readonly learnerCommit: string | null
    readonly chaos: Record<string, string>
    readonly upTo: Array<CaseUpToEntry>
    readonly failed?: CaseFailure | undefined
}

/** A `case.hint` event. */
export interface CaseHintEvent {
    readonly type: "case.hint"
    readonly lessonId: string
    readonly caseId: string
    readonly level: 1 | 2 | 3
    readonly at: string
}

/** A `case.reset` event. */
export interface CaseResetEvent {
    readonly type: "case.reset"
    readonly lessonId: string
    readonly caseId: string
    readonly stashedBranch: string
    readonly at: string
}

/** One event of a timeline. */
export interface TraceEvent {
    readonly atMs: number
    readonly service: string
    readonly kind: TraceKind
    readonly text: string
    readonly amount?: number | undefined
    readonly status?: number | undefined
    readonly failed?: true | undefined
}

/** A `case.trace` event. */
export interface CaseTraceEvent {
    readonly type: "case.trace"
    readonly lessonId: string
    readonly caseId: string
    readonly ranAt: string
    readonly events: Array<TraceEvent>
}

/** Any lab case event. */
export type CaseEvent = CaseResultEvent | CaseHintEvent | CaseResetEvent | CaseTraceEvent

/** The type tag of a case event. */
export type CaseEventType = CaseEvent["type"]

/** Why a case failed: the invariant that broke and the assertion's words. */
export const CASE_FAILURE: z.ZodType<CaseFailure> = z
    .object({
        invariant: SLUG.nullable(),
        invariants: z.array(SLUG).max(CASE_INVARIANTS_MAX).optional(),
        message: z.string().max(CASE_MESSAGE_MAX),
        expected: z.string().max(CASE_VALUE_MAX).optional(),
        actual: z.string().max(CASE_VALUE_MAX).optional(),
    })
    .strict()

/** `case.result`: one run of a case and every case before it. */
export const CASE_RESULT_EVENT: z.ZodType<CaseResultEvent> = z
    .object({
        type: z.literal("case.result"),
        lessonId: SLUG,
        caseId: SLUG,
        kind: z.enum(CASE_KINDS),
        status: z.enum(CASE_STATUSES),
        ranAt: INSTANT,
        durationMs: z.number().int().min(0).max(86_400_000),
        learnerCommit: z.string().max(40).regex(/^[0-9a-f]{40}$/u).nullable(),
        chaos: z.custom<Record<string, string>>(isChaosMap, "Invalid chaos map"),
        upTo: z.array(z.object({ caseId: SLUG, status: z.enum(CASE_STATUSES) }).strict()).min(1).max(100),
        failed: CASE_FAILURE.optional(),
    })
    .strict()

/** `case.hint`: one hint level opened. */
export const CASE_HINT_EVENT: z.ZodType<CaseHintEvent> = z
    .object({
        type: z.literal("case.hint"),
        lessonId: SLUG,
        caseId: SLUG,
        level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        at: INSTANT,
    })
    .strict()

/** `case.reset`: the learner file was reset to a case's reference rung; `stashedBranch` holds the learner's own attempt. */
export const CASE_RESET_EVENT: z.ZodType<CaseResetEvent> = z
    .object({
        type: z.literal("case.reset"),
        lessonId: SLUG,
        caseId: SLUG,
        stashedBranch: z
            .string()
            .max(100)
            .regex(new RegExp(`^${CASE_STASH_BRANCH_PREFIX}[a-z0-9][a-z0-9-]{0,80}$`, "u")),
        at: INSTANT,
    })
    .strict()

/** One event of a run's timeline: what the lab logged, `atMs` after the first event of the scenario. */
export const TRACE_EVENT: z.ZodType<TraceEvent> = z
    .object({
        atMs: z.number().int().min(0).max(86_400_000),
        service: SLUG,
        kind: z.enum(TRACE_KINDS),
        text: z.string().min(1).max(TRACE_TEXT_MAX),
        amount: z.number().int().min(0).max(1_000_000_000_000).optional(),
        status: z.number().int().min(0).max(999).optional(),
        failed: z.literal(true).optional(),
    })
    .strict()

/** `case.trace`: the timeline of the run `ranAt` of a case that was not green. */
export const CASE_TRACE_EVENT: z.ZodType<CaseTraceEvent> = z
    .object({
        type: z.literal("case.trace"),
        lessonId: SLUG,
        caseId: SLUG,
        ranAt: INSTANT,
        events: z.array(TRACE_EVENT).min(1).max(TRACE_EVENTS_MAX),
    })
    .strict()

/** Any lab case event. */
export const CASE_EVENT: z.ZodType<CaseEvent> = z.union([
    CASE_RESULT_EVENT,
    CASE_HINT_EVENT,
    CASE_RESET_EVENT,
    CASE_TRACE_EVENT,
])
