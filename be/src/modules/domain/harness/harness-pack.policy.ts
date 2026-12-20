import type { HarnessPackPublishedKind } from "@modules/events/learning"
import type { HarnessStoreItem } from "./harness-store.policy"

/** One live item as the import holds it when it announces it: the converted item, its version and its stored tarball. */
export interface HarnessPackRow extends Pick<HarnessStoreItem, "kind" | "key" | "hash" | "content"> {
    /** The content version (the commit) of the live item. */
    readonly version: string
    /** The stored gzip tarball, or null when the item ships none. */
    readonly pack: Uint8Array | null
}

/** The objects one announcement stores before it names them: the tarball, and the build record of a build as JSON. */
export interface HarnessPackUpload {
    /** Which item. */
    readonly kind: HarnessPackPublishedKind
    /** The content key of the item. */
    readonly key: string
    /** The content version (the commit) of the live item. */
    readonly version: string
    /** The gzip tarball bytes. */
    readonly pack: Uint8Array
    /** The build record of a build as UTF-8 JSON bytes, or null for any other kind. */
    readonly build: Uint8Array | null
}

/** The announcement of an item that ships a tarball, or null for one that is not announced. */
export type MaybeHarnessPackUpload = HarnessPackUpload | null

const isPackKind = (kind: string): kind is HarnessPackPublishedKind =>
    kind === "build" || kind === "doctor-pack" || kind === "trap"

/**
 * What announcing a live item stores: its tarball, and its build record for a build. An item of another kind (a guide, a doc, a
 * probe) or one with no stored tarball is announced to nobody (null).
 */
export const harnessPackUploadOf = (row: HarnessPackRow): MaybeHarnessPackUpload => {
    if (!isPackKind(row.kind) || row.pack === null) return null
    return {
        kind: row.kind,
        key: row.key,
        version: row.version,
        pack: row.pack,
        build: row.kind === "build" ? Buffer.from(JSON.stringify(row.content), "utf8") : null,
    }
}
