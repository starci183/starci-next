import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import type { LocalEmbeddingsClient } from "@modules/integrations/ai-gateway"
import { Secret } from "@modules/platform/config"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { EMBEDDING_DIMENSIONS } from "./mcp-embedding.policy"
import { MCP_INDEX_OPTIONS } from "./mcp-index.decorators"
import type { McpIndexOptions } from "./mcp-index.options"
import { McpLogEvent } from "./mcp.log-events"
import { McpRouterAdapter, batchesOf, localBaseUrlOf } from "./mcp-router.adapter"

const EMBED = { url: "http://embed.test:11434/", apiKey: new Secret("embed-token"), model: "qwen3-embedding:8b" }

const build = async (embed: McpIndexOptions["embed"]) => {
    const logger = mock<Logger>()
    const options: McpIndexOptions = { embed, qdrant: null }
    const moduleRef = await Test.createTestingModule({
        providers: [
            McpRouterAdapter,
            { provide: MCP_INDEX_OPTIONS, useValue: options },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { adapter: moduleRef.get(McpRouterAdapter), logger }
}

/** A vector the embedder would answer: full size, so truncation keeps it. */
const vectorOf = (value: number): Array<number> => new Array<number>(EMBEDDING_DIMENSIONS).fill(value)

/** The items one embeddings call answers. */
type EmbeddingItems = Awaited<ReturnType<LocalEmbeddingsClient["embedBatch"]>>

const answer = (data: EmbeddingItems): Response =>
    new Response(JSON.stringify({ object: "list", data, model: EMBED.model }), {
        status: 200,
        headers: { "content-type": "application/json" },
    })

describe("localBaseUrlOf", () => {
    it("names the OpenAI-compatible base of an Ollama server with or without /v1 and trailing slashes", () => {
        expect(localBaseUrlOf("http://host:11434")).toBe("http://host:11434/v1")
        expect(localBaseUrlOf("http://host:11434//")).toBe("http://host:11434/v1")
        expect(localBaseUrlOf("http://host:11434/v1/")).toBe("http://host:11434/v1")
    })
})

describe("batchesOf", () => {
    it("cuts texts in order into batches of at most 16 texts", () => {
        const texts = Array.from({ length: 33 }, (_, index) => `t${index}`)

        const batches = batchesOf(texts)

        expect(batches.map((batch) => batch.length)).toEqual([16, 16, 1])
        expect(batches.flat()).toEqual(texts)
    })

    it("cuts by characters as well and sends a text longer than a batch alone", () => {
        const long = "x".repeat(13_000)
        const half = "y".repeat(7_000)

        expect(batchesOf([half, half, long, "z"]).map((batch) => batch.length)).toEqual([1, 1, 1, 1])
        expect(batchesOf(["a", "b"])).toEqual([["a", "b"]])
        expect(batchesOf([])).toEqual([])
    })
})

describe("McpRouterAdapter", () => {
    afterEach(() => {
        jest.restoreAllMocks()
    })

    it("is off with no embedder declared and answers null without a call", async () => {
        const fetchSpy = jest.spyOn(globalThis, "fetch")
        const { adapter } = await build(null)

        expect(adapter.isConfigured).toBe(false)
        expect(adapter.model).toBe(`off/${EMBEDDING_DIMENSIONS}`)
        await expect(adapter.embed(["hello"])).resolves.toBeNull()
        expect(fetchSpy).not.toHaveBeenCalled()
    })

    it("names the declared model and its vector size", async () => {
        const { adapter } = await build(EMBED)

        expect(adapter.isConfigured).toBe(true)
        expect(adapter.model).toBe(`qwen3-embedding:8b/${EMBEDDING_DIMENSIONS}`)
    })

    it("embeds texts as unit vectors in the order of their index", async () => {
        jest.spyOn(globalThis, "fetch").mockImplementation(() =>
            Promise.resolve(answer([
                { index: 1, embedding: vectorOf(2) },
                { index: 0, embedding: vectorOf(1) },
            ])),
        )
        const { adapter } = await build(EMBED)

        const vectors = await adapter.embed(["first", "second"])

        expect(vectors).toHaveLength(2)
        const norm = Math.sqrt((vectors?.[0] ?? []).reduce((sum, value) => sum + value * value, 0))
        expect(norm).toBeCloseTo(1, 10)
        expect(vectors?.[0]).toHaveLength(EMBEDDING_DIMENSIONS)
    })

    it("answers null when the embedder answers fewer vectors than texts", async () => {
        jest.spyOn(globalThis, "fetch").mockImplementation(() => Promise.resolve(answer([{ index: 0, embedding: vectorOf(1) }])))
        const { adapter } = await build(EMBED)

        await expect(adapter.embed(["first", "second"])).resolves.toBeNull()
    })

    it("answers null when a vector cannot be scaled to unit length", async () => {
        jest.spyOn(globalThis, "fetch").mockImplementation(() => Promise.resolve(answer([{ index: 0, embedding: vectorOf(0) }])))
        const { adapter } = await build(EMBED)

        await expect(adapter.embed(["first"])).resolves.toBeNull()
    })

    it("logs the failure and answers null when the embedder refuses the call", async () => {
        jest.spyOn(globalThis, "fetch").mockImplementation(() =>
            Promise.resolve(
                new Response(JSON.stringify({ error: { message: "bad input", type: "invalid_request_error", code: "invalid_request" } }), {
                    status: 400,
                    headers: { "content-type": "application/json" },
                }),
            ),
        )
        const { adapter, logger } = await build({ ...EMBED, apiKey: null })

        await expect(adapter.embed(["first"])).resolves.toBeNull()
        expect(logger.error).toHaveBeenCalledWith(McpLogEvent.EmbedFailed, expect.anything())
    })
})
