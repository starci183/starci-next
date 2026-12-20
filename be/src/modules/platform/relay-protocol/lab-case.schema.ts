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
    /** The slug of the invariant that broke first, or null when the failure was not tied to a named invariant. */
    readonly invariant: string | null
    /** Every failed invariant slug the run listed, capped at the schema's maximum count. */
    readonly invariants?: Array<string> | undefined
    /** The assertion's message, shown to the learner as the reason the case went red. */
    readonly message: string
    /** The value the assertion expected, as text, when the assertion compared two values. */
    readonly expected?: string | undefined
    /** The value the assertion actually saw, as text, when the assertion compared two values. */
    readonly actual?: string | undefined
}

/** One covered case entry inside a `case.result` event. */
export interface CaseUpToEntry {
    /** The slug of a case that this run covered, one of the cases at or before the reported case. */
    readonly caseId: string
    /** How that covered case came out in this run: green, red or error. */
    readonly status: CaseStatus
}

/**
 * One run of a lab case together with every earlier case it covers, as the learner's relay reports it.
 */
export interface CaseResultEvent {
    /** Type tag fixed to "case.result", which selects this event shape on the receiving side. */
    readonly type: "case.result"
    /** The slug of the lesson the case belongs to. */
    readonly lessonId: string
    /** The slug of the case that was run. */
    readonly caseId: string
    /** Whether the case is happy (passes from the first rung) or unhappy (a failure to fix). */
    readonly kind: CaseKind
    /** The verdict of this run: green, red or error. */
    readonly status: CaseStatus
    /** When the run started, as an ISO-8601 UTC instant with a Z suffix. */
    readonly ranAt: string
    /** How long the run took, in whole milliseconds, capped at one day. */
    readonly durationMs: number
    /** The learner's commit hash (40 lowercase hex characters) at the time of the run, or null when there was none. */
    readonly learnerCommit: string | null
    /** The chaos switches that were on for this run, keyed by switch name. */
    readonly chaos: Record<string, string>
    /** The cases this run covered, with the status each reached; always at least one entry. */
    readonly upTo: Array<CaseUpToEntry>
    /** The failure details of a red or errored run; absent when the run was green. */
    readonly failed?: CaseFailure | undefined
}

/**
 * One hint level the learner opened on a case.
 */
export interface CaseHintEvent {
    /** Type tag fixed to "case.hint", which selects this event shape on the receiving side. */
    readonly type: "case.hint"
    /** The slug of the lesson the hinted case belongs to. */
    readonly lessonId: string
    /** The slug of the case the hint was opened on. */
    readonly caseId: string
    /** The hint level the learner opened, which is 1, 2 or 3. */
    readonly level: 1 | 2 | 3
    /** When the learner opened the hint, as an ISO-8601 UTC instant with a Z suffix. */
    readonly at: string
}

/**
 * The learner's file reset to a case's reference rung, with their own attempt kept on a stash branch.
 */
export interface CaseResetEvent {
    /** Type tag fixed to "case.reset", which selects this event shape on the receiving side. */
    readonly type: "case.reset"
    /** The slug of the lesson the reset case belongs to. */
    readonly lessonId: string
    /** The slug of the case whose reference rung the learner's file was reset to. */
    readonly caseId: string
    /** The name of the branch that holds the learner's own work before the reset, so nothing is lost. */
    readonly stashedBranch: string
    /** When the reset happened, as an ISO-8601 UTC instant with a Z suffix. */
    readonly at: string
}

/** One event of a timeline. */
export interface TraceEvent {
    /** Milliseconds from the first event of the scenario to this one, a whole number from zero to one day. */
    readonly atMs: number
    /** The slug of the service that logged this event, such as the API or the database. */
    readonly service: string
    /** The category of the event: a request, a response, a chaos injection or a database call. */
    readonly kind: TraceKind
    /** The one-line description the lab logged for this event, at most 200 characters. */
    readonly text: string
    /** A whole-number amount the event carried, up to one trillion, present only on events that carry one. */
    readonly amount?: number | undefined
    /** The HTTP-style status code of the event, from 0 to 999, when the event carries one. */
    readonly status?: number | undefined
    /** Set to true only on an event that failed; absent otherwise. */
    readonly failed?: true | undefined
}

/**
 * The timeline of one run of a case that was not green, as the lab logged it.
 */
export interface CaseTraceEvent {
    /** Type tag fixed to "case.trace", which selects this event shape on the receiving side. */
    readonly type: "case.trace"
    /** The slug of the lesson the traced case belongs to. */
    readonly lessonId: string
    /** The slug of the case whose run was traced. */
    readonly caseId: string
    /** When the traced run started, as an ISO-8601 UTC instant with a Z suffix; it ties the timeline to its case.result. */
    readonly ranAt: string
    /** The ordered timeline entries of the run, between one and one hundred of them. */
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
