import { isRecord } from "@modules/platform/primitives"
import {
    CASE_EVENT,
    CASE_HINT_EVENT,
    CASE_RESET_EVENT,
    CASE_RESULT_EVENT,
    CASE_TRACE_EVENT,
    type CaseEvent,
    type CaseEventType,
} from "./lab-case.schema"

/** The name of a case upload mutation. */
export type CaseEventMutation =
    | "relayLabCaseResult"
    | "relayLabCaseHint"
    | "relayLabCaseReset"
    | "relayLabCaseTrace"

/** The upload mutation of each event type: the core door's names, and the relay's offline queue's. */
export const CASE_EVENT_MUTATIONS: Readonly<Record<CaseEventType, CaseEventMutation>> = {
    "case.result": "relayLabCaseResult",
    "case.hint": "relayLabCaseHint",
    "case.reset": "relayLabCaseReset",
    "case.trace": "relayLabCaseTrace",
}

/** The GraphQL input type of each case upload mutation. */
export const CASE_EVENT_INPUT_TYPES: Readonly<Record<CaseEventMutation, string>> = {
    relayLabCaseResult: "RelayLabCaseResultInput",
    relayLabCaseHint: "RelayLabCaseHintInput",
    relayLabCaseReset: "RelayLabCaseResetInput",
    relayLabCaseTrace: "RelayLabCaseTraceInput",
}

/** The task id of a lab's uploads, the same one the lab's signed manifests carry: `course:<course>/<lesson>`. */
export const caseTaskIdOf = (courseId: string, lessonId: string): string => `course:${courseId}/${lessonId}`

/** One chaos switch on the wire. */
export interface WireChaos {
    readonly key: string
    readonly value: string
}

/** Queue envelope carried alongside a lab case upload. */
export interface CaseEventEnvelope {
    readonly eventId: string
    readonly taskId: string
}

/** The upload input of an event: the queue envelope plus the event, `type` dropped (the mutation names it), `chaos` as a list. */
export type CaseEventInput = Readonly<Record<string, unknown>> & CaseEventEnvelope

/** Raw input record received by a case upload mutation. */
export interface RawCaseUploadInput {
    readonly [key: string]: unknown
}

/** Mutation name and upload payload for one lab case event. */
export interface CaseEventUpload {
    readonly mutation: CaseEventMutation
    readonly input: CaseEventInput
}

/** The mutation and the input that carry an event; `eventId` keeps a resend from counting twice. */
export const caseEventInputOf = (event: CaseEvent, envelope: CaseEventEnvelope): CaseEventUpload => {
    const { type, ...fields } = event
    const wire =
        "chaos" in fields
            ? {
                  ...fields,
                  chaos: Object.entries(fields.chaos).map(([key, value]): WireChaos => ({ key, value })),
              }
            : fields
    return { mutation: CASE_EVENT_MUTATIONS[type], input: { ...envelope, ...wire } }
}

/** Validated case event read from a wire upload. */
export interface CaseEventReadValid {
    readonly kind: "event"
    readonly event: CaseEvent
    readonly eventId: string
    readonly taskId: string
}

/** Rejected case event read from a wire upload. */
export interface CaseEventReadInvalid {
    readonly kind: "invalid"
    readonly problems: ReadonlyArray<string>
}

/** What reading an upload back into an event came to. */
export type CaseEventRead = CaseEventReadValid | CaseEventReadInvalid

const eventTypeOfMutation = (mutation: CaseEventMutation): CaseEventType => {
    switch (mutation) {
        case "relayLabCaseResult":
            return "case.result"
        case "relayLabCaseHint":
            return "case.hint"
        case "relayLabCaseReset":
            return "case.reset"
        case "relayLabCaseTrace":
            return "case.trace"
    }
}

const schemaOfEventType = (type: CaseEventType): typeof CASE_EVENT => {
    switch (type) {
        case "case.result":
            return CASE_RESULT_EVENT
        case "case.hint":
            return CASE_HINT_EVENT
        case "case.trace":
            return CASE_TRACE_EVENT
        case "case.reset":
            return CASE_RESET_EVENT
    }
}

const parseWireChaos = (chaos: unknown): unknown => {
    if (!Array.isArray(chaos)) return chaos
    const pairs: Array<[string, string]> = []
    for (const item of chaos) {
        if (isRecord(item) && "key" in item && "value" in item) {
            pairs.push([String(item["key"]), String(item["value"])])
        } else {
            pairs.push(["", ""])
        }
    }
    return Object.fromEntries(pairs)
}

/**
 * The event an upload input carries, checked with the event's schema: the door's side of `caseEventInputOf`. Unknown fields are
 * refused rather than dropped, so a relay and a door that disagree about the protocol fail loudly instead of losing a field.
 */
export const caseEventOfInput = (mutation: CaseEventMutation, input: RawCaseUploadInput): CaseEventRead => {
    const type = eventTypeOfMutation(mutation)
    const { eventId, taskId, chaos, ...rest } = input
    if (typeof eventId !== "string" || typeof taskId !== "string") {
        return { kind: "invalid", problems: ["an upload needs a known mutation, an eventId and a taskId"] }
    }
    const chaosRecord = parseWireChaos(chaos)
    const candidate = { type, ...rest, ...(chaos === undefined ? {} : { chaos: chaosRecord }) }
    const checked = schemaOfEventType(type).safeParse(candidate)
    return checked.success
        ? { kind: "event", event: checked.data, eventId, taskId }
        : { kind: "invalid", problems: checked.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) }
}
