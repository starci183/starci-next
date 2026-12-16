import type { QdrantConfig } from "./qdrant.config"

export type { QdrantConfig } from "./qdrant.config"

/** What the module is registered with: the service and the payload fields the filters read (each is indexed). */
export interface QdrantOptions extends QdrantConfig {
    /** Whether this capability is available app-wide. */
    readonly isGlobal?: boolean
    /** The payload fields the filters read; each gets a keyword index so a filtered search stays fast. */
    readonly payloadIndexes: ReadonlyArray<string>
}
