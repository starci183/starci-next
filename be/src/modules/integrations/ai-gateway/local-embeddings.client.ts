import { createRouter, localModel } from "@starci/ai-router/gateway"

/** Configuration for a local OpenAI-compatible embeddings client. */
export interface LocalEmbeddingsConfig {
    /** Base URL of the OpenAI-compatible embeddings endpoint (e.g. Ollama `/v1`). */
    readonly baseUrl: string
    /** Model identifier pinned on the local provider. */
    readonly model: string
    /** Output embedding dimensions for MRL-capable models. */
    readonly dimensions: number
    /** Optional API key resolver for authenticated local gateways. */
    readonly resolveApiKey?: (() => string | undefined) | undefined
}

/** One embedding item returned by a local embeddings call. */
export interface LocalEmbeddingItem {
    /** Zero-based position of the input text in the batch. */
    readonly index: number
    /** Embedding vector returned by the provider. */
    readonly embedding: unknown
}

/** Minimal client interface for local batch embeddings backed by `@starci/ai-router`. */
export interface LocalEmbeddingsClient {
    /** Computes embeddings for an ordered batch of input strings. */
    embedBatch(input: ReadonlyArray<string>): Promise<ReadonlyArray<LocalEmbeddingItem>>
}

const PROFILE = "local-embed"

/** Creates a pinned local embeddings client backed by `@starci/ai-router/gateway`. */
export const createLocalEmbeddingsClient = (config: LocalEmbeddingsConfig): LocalEmbeddingsClient => {
    const router = createRouter({
        providers: [
            {
                id: "gpu",
                kind: "local",
                baseUrl: config.baseUrl,
                keys:
                    config.resolveApiKey === undefined
                        ? []
                        : [{ alias: "embed", resolve: config.resolveApiKey }],
                models: [localModel(config.model, { dimensions: config.dimensions })],
            },
        ],
        profiles: { [PROFILE]: { pinned: true, model: config.model, providers: ["gpu"] } },
    })
    return {
        async embedBatch(input: ReadonlyArray<string>): Promise<ReadonlyArray<LocalEmbeddingItem>> {
            const { data } = await router.embeddings({ model: config.model, input: [...input] }, { profile: PROFILE })
            return data
        },
    }
}
