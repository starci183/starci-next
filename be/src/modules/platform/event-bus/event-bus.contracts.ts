export { BUS, BUS_ERROR_CODES, BusError, defineEvent } from "@starci/bus"
export type { EventDefinition, MessageBus } from "@starci/bus"

/** Minimal topic and parser contract satisfied by `@starci/bus` event definitions. */
export interface EventParser<TPayload extends object = object> {
    /** Bus topic name. */
    readonly topic: string
    /** Validates and parses the raw envelope payload. */
    parse(raw: unknown): TPayload
}

/** Payload carrying an optional nullable link field. */
export interface NullableLinkPayload {
    /** Optional nullable destination link. */
    readonly link?: string | null | undefined
}

/** Optional non-null link property. */
export interface OptionalLinkField {
    /** Optional destination link. */
    readonly link?: string | undefined
}

/** Payload with nullable `link` normalized to `string | undefined`. */
export type OptionalLinkPayload<TPayload extends NullableLinkPayload> = Omit<TPayload, "link"> & OptionalLinkField

/** Validated event object carrying a typed payload. */
export interface DeliveredEvent<TPayload extends object = object> {
    /** Typed payload parsed from the bus envelope. */
    readonly payload: TPayload
}

/** Delivered bus event envelope passed to a reactor consumer. */
export interface EventDelivery<TPayload extends object = object> {
    /** Stable event identifier used for idempotent inbox claims. */
    readonly eventId: string
    /** Validated event carrying the typed payload. */
    readonly event: DeliveredEvent<TPayload>
}

/** Event class binding a static event name literal to its parser definition. */
export interface EventClass<TPayload extends object = object> {
    /** Canonical event name matching the bus topic. */
    readonly eventName: string
    /** Event definition providing the topic and payload parser. */
    readonly definition: EventParser<TPayload>
}

/** Contract implemented by every reactor event consumer. */
export interface EventConsumer<TPayload extends object = object, TDelivered extends object = TPayload> {
    /** Stable consumer identity used for inbox deduplication. */
    readonly name: string
    /** Event class declaring `static readonly eventName` and its definition. */
    readonly event: EventClass<TPayload>
    /** Handles one validated event delivery. */
    handle(delivery: EventDelivery<TDelivered>): Promise<void>
}
