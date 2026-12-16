import type { Secret } from "@modules/platform/config"

/** How the app reaches its Qdrant service, as the environment says it. */
export interface QdrantConfig {
    /** The base address of the service, without a trailing slash. */
    readonly url: string
    /** The API key of the service, sealed; null for a service that asks for none (a private network). */
    readonly apiKey: Secret | null
    /** How long one call may take, milliseconds. */
    readonly timeoutMs: number
    /** The one collection of the app vectors. */
    readonly collection: string
    /** The size of every vector: the dimensions of the embeddings the app stores. */
    readonly dimensions: number
}
