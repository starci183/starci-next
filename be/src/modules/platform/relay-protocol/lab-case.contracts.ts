import { isRecord } from "@modules/platform/primitives"

const CHAOS_KEY_RE = /^[A-Z][A-Z0-9_]{0,63}$/u
const CHAOS_ENTRIES_MAX = 50
const CHAOS_VALUE_MAX = 200

/** Validates a bounded chaos switch map of uppercase keys to short string values. */
export const isChaosMap = (value: unknown): value is Record<string, string> => {
    if (!isRecord(value)) return false
    const entries = Object.entries(value)
    if (entries.length > CHAOS_ENTRIES_MAX) return false
    return entries.every(
        ([key, entry]) => CHAOS_KEY_RE.test(key) && typeof entry === "string" && entry.length <= CHAOS_VALUE_MAX,
    )
}

/** How far one case got: green (every test of it passed), red (a test failed), error (it could not be judged). */
export const CASE_STATUSES = ["green", "red", "error"] as const

/** The status of a case in a `case.result`. */
export type CaseStatus = (typeof CASE_STATUSES)[number]

/** Happy cases pass from the first rung; unhappy cases are the ones the learner fixes. */
export const CASE_KINDS = ["happy", "unhappy"] as const

/** Either "happy" (should pass from the first rung) or "unhappy" (a failure the learner is expected to fix). */
export type CaseKind = (typeof CASE_KINDS)[number]

/** The longest failure message a result carries. */
export const CASE_MESSAGE_MAX = 1000

/** The most failed invariants a result lists. */
export const CASE_INVARIANTS_MAX = 30

/** The longest expected or actual value a result carries. */
export const CASE_VALUE_MAX = 300

/** The prefix of the branch a reset keeps the learner's own work on. */
export const CASE_STASH_BRANCH_PREFIX = "cua-toi-luu-"

/** The kinds of a timeline event. */
export const TRACE_KINDS = ["request", "response", "chaos", "db"] as const

/** The kind of a timeline event. */
export type TraceKind = (typeof TRACE_KINDS)[number]

/** The most events a stored timeline holds. */
export const TRACE_EVENTS_MAX = 100

/** The longest text of one timeline event. */
export const TRACE_TEXT_MAX = 200
