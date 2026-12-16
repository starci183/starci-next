import type { CourseRunTimelineView } from "@starci-next/ui"
import type { CourseCase, CourseCaseTraceRecord } from "./lesson"
import type { CourseLoopWords } from "./words"

const atWordsOf = (atMs: number): string => {
    if (atMs < 1000) return `+${String(atMs)} ms`
    const seconds = (atMs / 1000).toFixed(1)
    return `+${seconds.endsWith(".0") ? seconds.slice(0, -2) : seconds} s`
}

const groupThousands = (amount: number): string => {
    const digits = String(Math.trunc(Math.abs(amount)))
    const parts: string[] = []
    for (let i = digits.length; i > 0; i -= 3) parts.unshift(digits.slice(Math.max(0, i - 3), i))
    return `${amount < 0 ? "-" : ""}${parts.join(".")}`
}

const DONG_SYMBOL = String.fromCodePoint(0x111)
const moneyWordsOf = (amount: number): string => `${groupThousands(amount)}${DONG_SYMBOL}`

const statusWordsOf = (status: number | null, noResponse: string): string => {
    if (status === null) return ""
    return status === 0 ? noResponse : String(status)
}

const kindOf = (kind: string): "request" | "response" | "chaos" | "db" =>
    kind === "response" || kind === "chaos" || kind === "db" ? kind : "request"

/** Builds the timeline view for the newest red run of a course case. */
export const timelineOf = (
    item: CourseCase,
    trace: CourseCaseTraceRecord | null | undefined,
    words: CourseLoopWords,
): CourseRunTimelineView | undefined => {
    const run = item.mark?.lastRun
    const isRed = item.state === "red" || item.state === "error"
    if (!isRed || run === null || run === undefined || trace === null || trace === undefined) return undefined
    if (new Date(trace.ranAt).getTime() !== new Date(run.ranAt).getTime() || trace.events.length === 0) return undefined
    const { timeline } = words
    return {
        title: timeline.title,
        events: trace.events.map((event, index) => {
            const row = {
                id: `${String(index)}-${String(event.atMs)}`,
                service: event.failed ? "" : event.service,
                text: event.text,
                meta: [
                    event.failed ? timeline.failed : atWordsOf(event.atMs),
                    event.failed ? "" : timeline.kind[kindOf(event.kind)],
                    event.amount === null ? "" : moneyWordsOf(event.amount),
                    statusWordsOf(event.status, timeline.noResponse),
                ]
                    .filter((part) => part !== "")
                    .join(" · "),
                isFailed: event.failed,
                isBroken: event.failed,
            }
            return row
        }),
    }
}
