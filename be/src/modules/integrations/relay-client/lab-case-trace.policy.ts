import { TRACE_EVENTS_MAX, TRACE_KINDS, TRACE_TEXT_MAX, type CaseTraceEvent, type TraceEvent } from "@modules/platform/relay-protocol"
import { isRecord, jsonOf } from "./json.mapper"
import type { LabCase, LabManifest } from "./lab-manifest.policy"
import { trimDashes } from "./lab-report.policy"

/**
 * The timeline of a red run (`reports/case-events.json`, written next to the JUnit report by the lab's own case runner): what the lab
 * logged across its services as `{ at_ms, service, kind, text, amount?, status?, failed? }`. The file is the lab's, so it is read with the
 * care of any file a lab wrote: a line the protocol would refuse (an unknown kind, no text, a negative time) is dropped, never the whole
 * timeline, and a file that is not JSON, names another case, or holds no usable line sends nothing. The run still reports its result.
 */
export const CASE_EVENTS_FILE = "case-events.json"

/** How many lines of the head and of the tail are kept when a timeline is over the bound: the start and the end of a story are what teach. */
const KEEP_HEAD = 60

/** A service name as the protocol writes it: lowercase letters, digits and dashes. */
const serviceOf = (value: unknown): string | null => {
    if (typeof value !== "string") return null
    const slug = trimDashes(value.toLowerCase().replaceAll(/[^a-z0-9]+/gu, "-")).slice(0, 40)
    return slug === "" ? null : slug
}

const countOf = (value: unknown, max: number): number | undefined =>
    typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : undefined

/** One line of the lab's file as a protocol event, or null when it cannot be made into one. */
const eventOf = (raw: unknown): TraceEvent | null => {
    if (!isRecord(raw)) return null
    const atMs = typeof raw.at_ms === "number" && Number.isFinite(raw.at_ms) ? Math.max(0, Math.round(raw.at_ms)) : null
    const service = serviceOf(raw.service)
    const kind = TRACE_KINDS.find((each) => each === raw.kind)
    const text = typeof raw.text === "string" ? raw.text.trim().slice(0, TRACE_TEXT_MAX) : ""
    if (atMs === null || atMs > 86_400_000 || service === null || kind === undefined || text === "") return null
    const amount = countOf(raw.amount, 1_000_000_000_000)
    const status = countOf(raw.status, 999)
    return {
        atMs,
        service,
        kind,
        text,
        ...(amount === undefined ? {} : { amount }),
        ...(status === undefined ? {} : { status }),
        ...(raw.failed === true ? { failed: true as const } : {}),
    }
}

/** The lines of a timeline kept within the bound: all of them, or the first part and the last part. */
const boundedOf = (events: ReadonlyArray<TraceEvent>): ReadonlyArray<TraceEvent> =>
    events.length <= TRACE_EVENTS_MAX
        ? events
        : [...events.slice(0, KEEP_HEAD), ...events.slice(events.length - (TRACE_EVENTS_MAX - KEEP_HEAD))]

/**
 * The `case.trace` event of a red run of `item`, from the text of the lab's `case-events.json`; null when there is no file, it is not a
 * timeline of this case, or no line of it is usable. `ranAt` is the `ranAt` of the run's `case.result`, which the page matches it by.
 */
export const caseTraceEventOf = (
    manifest: LabManifest,
    item: LabCase,
    ranAt: string,
    text: string | null,
): CaseTraceEvent | null => {
    if (text === null) return null
    const read = jsonOf(text)
    if (read.kind !== "read" || !isRecord(read.value) || read.value.caseId !== item.id || !Array.isArray(read.value.events))
        return null
    const events = boundedOf(
        Array.from(read.value.events)
            .map((raw) => eventOf(raw))
            .filter((event): event is TraceEvent => event !== null),
    )
    return events.length === 0 ? null : { type: "case.trace", lessonId: manifest.lessonId, caseId: item.id, ranAt, events: [...events] }
}
