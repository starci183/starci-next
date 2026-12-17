/** Minimal topic and parser contract satisfied by `@starci/bus` event definitions. */
export interface EventParser<TPayload extends object = object> {
    /** Bus topic name. */
    readonly topic: string
    /** Validates and parses the raw envelope payload. */
    parse(raw: unknown): TPayload
}
