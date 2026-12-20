import { Test } from "@nestjs/testing"
import { createLocalEmbeddingsClient, type LocalEmbeddingsClient, type LocalEmbeddingsConfig } from "./local-embeddings.client"

/** A local MRL embedding model the router knows, cut to three dimensions by the spec. */
const MODEL = "qwen3-embedding:4b"
const BASE_URL = "http://gpu.localhost:11434/v1"

const FACTORY: unique symbol = Symbol("spec.ai-gateway.local-embeddings")

/** One request the local embeddings endpoint saw. */
interface SeenRequest {
    readonly url: string
    readonly authorization: string | null
    readonly body: unknown
}

/** What reading a request body as JSON came to. */
type BodyRead = { readonly kind: "json"; readonly value: unknown } | { readonly kind: "unreadable"; readonly cause: unknown }

/** The request body as JSON, or why it is not JSON text. */
const bodyOf = (body: unknown): BodyRead => {
    try {
        const value: unknown = JSON.parse(typeof body === "string" ? body : "")
        return { kind: "json", value }
    } catch (cause) {
        return { kind: "unreadable", cause }
    }
}

/** The url a fetch was called with. */
const urlOf = (input: string | URL | Request): string => {
    if (typeof input === "string") return input
    return input instanceof URL ? input.href : input.url
}

/** The inputs of an embeddings request body. */
const inputsOf = (body: unknown): ReadonlyArray<unknown> => {
    const input: unknown = typeof body === "object" && body !== null && "input" in body ? body.input : []
    return Array.isArray(input) ? input : []
}

/**
 * Replaces the global `fetch` the router calls with an OpenAI-compatible embeddings endpoint answering one 4-dimension vector
 * per input; the requests it saw are pushed into `seen`.
 */
const answerEmbeddings = (seen: Array<SeenRequest>): void => {
    jest.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
        const read = bodyOf(init?.body)
        const body = read.kind === "json" ? read.value : null
        seen.push({
            url: urlOf(input),
            authorization: new Headers(init?.headers).get("authorization"),
            body,
        })
        const texts = inputsOf(body)
        return Promise.resolve(
            new Response(
                JSON.stringify({
                    object: "list",
                    model: MODEL,
                    data: texts.map((_text, index) => ({ object: "embedding", index, embedding: [index, 0.5, 1, 0.25] })),
                    usage: { prompt_tokens: texts.length, total_tokens: texts.length },
                }),
                { status: 200, headers: { "content-type": "application/json" } },
            ),
        )
    })
}

const build = async (config: LocalEmbeddingsConfig): Promise<LocalEmbeddingsClient> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: FACTORY, useValue: createLocalEmbeddingsClient }],
    }).compile()
    return moduleRef.get<typeof createLocalEmbeddingsClient>(FACTORY)(config)
}

describe("createLocalEmbeddingsClient", () => {
    const seen: Array<SeenRequest> = []

    beforeEach(() => {
        seen.splice(0)
        answerEmbeddings(seen)
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    it("embeds a batch on the pinned local model and answers one vector per input in order, cut to its dimensions", async () => {
        const client = await build({ baseUrl: BASE_URL, model: MODEL, dimensions: 3 })

        const items = await client.embedBatch(["first", "second"])

        expect(items.map((item) => item.index)).toEqual([0, 1])
        expect(items.map((item) => (Array.isArray(item.embedding) ? item.embedding.length : 0))).toEqual([3, 3])
        expect(seen).toHaveLength(1)
        expect(seen[0]).toMatchObject({
            url: `${BASE_URL}/embeddings`,
            authorization: null,
            body: { model: MODEL, input: ["first", "second"] },
        })
    })

    it("sends the resolved key to an authenticated local gateway", async () => {
        const client = await build({
            baseUrl: BASE_URL,
            model: MODEL,
            dimensions: 3,
            resolveApiKey: () => "local-key",
        })

        await client.embedBatch(["only"])

        expect(seen[0]?.authorization).toBe("Bearer local-key")
    })
})
