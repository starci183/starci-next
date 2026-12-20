import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadContentRef,
    requirePayloadContentRef,
    requirePayloadRecord,
    requirePayloadString,
    type PayloadContentRef,
} from "@modules/events/shared"

/** The kinds of harness content that ship a tarball a paired device downloads. */
export type HarnessPackPublishedKind = "build" | "doctor-pack" | "trap"

/**
 * Payload emitted when learning publishes the live version of a harness item that ships a tarball. It carries claim checks into
 * the app's object storage, never the bytes, so no item is too large for the bus.
 */
export interface HarnessPackPublishedPayload {
    /** Which item: a build, the probe pack of a doctor tool or a trial trap. */
    readonly kind: HarnessPackPublishedKind
    /** The content key of the item (the build id, the tool or the trap id). */
    readonly key: string
    /** The content version (the commit) of the live item. */
    readonly version: string
    /** The stored gzip tarball. */
    readonly pack: PayloadContentRef
    /** The stored build record (JSON: runtime, keys, stages) of a build, or null for any other kind. */
    readonly build: PayloadContentRef | null
}

const parseKind = (raw: unknown): HarnessPackPublishedKind => {
    if (raw === "build" || raw === "doctor-pack" || raw === "trap") return raw
    throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: "kind" } })
}

/** Domain event published by learning when a harness item with a tarball becomes live (or is announced again unchanged). */
export const HarnessPackPublishedEvent: EventDefinition<HarnessPackPublishedPayload> =
    defineEvent<HarnessPackPublishedPayload>({
        topic: "learning.harness-pack-published",
        version: 1,
        parse: (raw: unknown): HarnessPackPublishedPayload => {
            const record = requirePayloadRecord(raw, "HarnessPackPublishedPayload")
            return {
                kind: parseKind(record["kind"]),
                key: requirePayloadString(record, "key"),
                version: requirePayloadString(record, "version"),
                pack: requirePayloadContentRef(record, "pack"),
                build: optionalPayloadContentRef(record, "build"),
            }
        },
    })

/** Wire contract payload for `learning.harness-pack-published` v1. */
export interface HarnessPackPublishedWirePayload {
    /** Kind of the item: `build`, `doctor-pack` or `trap`. */
    readonly kind: string
    /** Content key of the item. */
    readonly key: string
    /** Content version (the commit) of the live item. */
    readonly version: string
    /** Serialized claim check of the tarball (`{ key, sha256, size }`). */
    readonly packJson: string
    /** Serialized claim check of the build record of a build; absent for any other kind. */
    readonly buildJson?: string
}

/** Typed contract class for `learning.harness-pack-published` v1. */
export class HarnessPackPublishedContractEvent {
    /** Canonical event name listed in `be/contracts/learning/events.json`. */
    static readonly eventName = "learning.harness-pack-published"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated harness pack payload. */
        readonly payload: HarnessPackPublishedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: HarnessPackPublishedWirePayload): HarnessPackPublishedContractEvent {
        return new HarnessPackPublishedContractEvent(payload)
    }
}
