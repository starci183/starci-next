import { Test } from "@nestjs/testing"
import { fakeIds, mock } from "@starci/jest-preset"
import { HTTP_CLIENT, type HttpClient, type HttpResponse } from "@modules/platform/http"
import { IDS } from "@modules/platform/ids"
import { isRecord } from "@modules/platform/primitives"
import { QdrantClient } from "./qdrant.client"
import { QDRANT_OPTIONS } from "./qdrant.decorators"
import { QdrantError, QdrantErrorCode } from "./errors/qdrant.error"
import type { QdrantOptions } from "./qdrant.options"

const options: QdrantOptions = {
    url: "http://127.0.0.1:3293",
    apiKey: null,
    timeoutMs: 5000,
    collection: "starci-next",
    dimensions: 1024,
    payloadIndexes: ["kind", "access"],
}

type StubAnswer = HttpResponse | QdrantError
type HttpRequestArg = Parameters<HttpClient["request"]>[0]

interface QdrantHarness {
    readonly client: QdrantClient
    readonly http: jest.Mocked<HttpClient>
}

const make = async (answers: Array<StubAnswer>): Promise<QdrantHarness> => {
    const http = mock<HttpClient>()
    const ids = fakeIds("c0")
    http.request.mockImplementation(async () => {
        await Promise.resolve()
        const next = answers.shift() ?? { status: 200, body: {} }
        if (next instanceof QdrantError) throw next
        return next
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            QdrantClient,
            { provide: HTTP_CLIENT, useValue: http },
            { provide: QDRANT_OPTIONS, useValue: options },
            { provide: IDS, useValue: ids },
        ],
    }).compile()
    return { client: moduleRef.get(QdrantClient), http }
}

const requestAt = (http: jest.Mocked<HttpClient>, index: number): HttpRequestArg | undefined =>
    http.request.mock.calls[index]?.[0]

describe("QdrantClient.ensure", () => {
    it("creates the collection with the declared size and cosine distance, then the payload indexes", async () => {
        const { client, http } = await make([{ status: 200, body: { result: { exists: false } } }])
        await client.ensure()
        const calls = http.request.mock.calls.map(([req]) => [req.method, req.url.replace(options.url, "")])
        expect(calls).toEqual([
            ["GET", "/collections/starci-next/exists"],
            ["PUT", "/collections/starci-next"],
            ["PUT", "/collections/starci-next/index?wait=true"],
            ["PUT", "/collections/starci-next/index?wait=true"],
        ])
        expect(requestAt(http, 1)?.body).toEqual({
            vectors: { size: 1024, distance: "Cosine" },
            on_disk_payload: true,
        })
        expect(requestAt(http, 2)?.body).toEqual({ field_name: "kind", field_schema: "keyword" })
    })

    it("refuses a collection of another vector size", async () => {
        const { client } = await make([
            { status: 200, body: { result: { exists: true } } },
            { status: 200, body: { result: { config: { params: { vectors: { size: 768, distance: "Cosine" } } } } } },
        ])
        await expect(client.ensure()).rejects.toMatchObject({ code: QdrantErrorCode.Mismatch })
    })
})

describe("QdrantClient operations", () => {
    it("upserts points in batches with only keyword payload and no text", async () => {
        const { client, http } = await make([])
        await client.upsert(
            Array.from({ length: 130 }, (_, index) => ({
                pointId: `id${index}`,
                vector: [1],
                payload: { kind: "lesson" },
            })),
        )
        expect(http.request).toHaveBeenCalledTimes(2)
        const firstBody = requestAt(http, 0)?.body
        expect(isRecord(firstBody) && Array.isArray(firstBody.points) ? firstBody.points : []).toHaveLength(128)
        expect(isRecord(firstBody) && Array.isArray(firstBody.points) ? firstBody.points[0] : undefined).toEqual({
            id: "id0",
            vector: [1],
            payload: { kind: "lesson" },
        })
    })

    it("searches under a mandatory filter and answers ids with scores", async () => {
        const { client, http } = await make([
            { status: 200, body: { result: { points: [{ id: "p1", score: 0.8 }, { id: 7 }] } } },
        ])
        const found = await client.search(
            [
                { key: "kind", any: ["lesson"] },
                { key: "access", any: ["free", "premium"] },
            ],
            [1, 0],
            500,
        )
        expect(found).toEqual([{ pointId: "p1", score: 0.8 }])
        const body = requestAt(http, 0)?.body
        expect(isRecord(body) ? body.limit : undefined).toBe(100)
        expect(isRecord(body) ? body.filter : undefined).toEqual({
            must: [
                { key: "kind", match: { value: "lesson" } },
                { key: "access", match: { any: ["free", "premium"] } },
            ],
        })
        expect(isRecord(body) ? body.with_payload : undefined).toBe(false)
    })

    it("reads which points the collection holds in batches, without vectors or payloads", async () => {
        const { client, http } = await make([
            { status: 200, body: { result: [{ id: "id0" }, { id: 7 }] } },
            { status: 200, body: { result: [{ id: "id300" }] } },
        ])
        const held = await client.present(Array.from({ length: 301 }, (_, index) => `id${index}`))
        expect([...held]).toEqual(["id0", "id300"])
        expect(http.request).toHaveBeenCalledTimes(2)
        const body = requestAt(http, 0)?.body
        expect(isRecord(body) && Array.isArray(body.ids) ? body.ids : []).toHaveLength(256)
        expect(isRecord(body) ? [body.with_payload, body.with_vector] : []).toEqual([false, false])
        expect(requestAt(http, 0)?.url).toBe("http://127.0.0.1:3293/collections/starci-next/points")
    })

    it("refuses an unfiltered search and a condition with no value", async () => {
        const { client, http } = await make([])
        await expect(client.search([], [1], 5)).rejects.toMatchObject({ code: QdrantErrorCode.ScopeMissing })
        await expect(client.search([{ key: "kind", any: [] }], [1], 5)).rejects.toBeInstanceOf(QdrantError)
        expect(http.request).not.toHaveBeenCalled()
    })

    it("answers QDRANT_UNAVAILABLE for a network failure and QDRANT_REJECTED for a refusal", async () => {
        const down = await make([new QdrantError({ code: QdrantErrorCode.Unavailable })])
        await expect(down.client.remove(["p1"])).rejects.toMatchObject({ code: QdrantErrorCode.Unavailable })
        const refused = await make([{ status: 500, body: {} }])
        await expect(refused.client.setPayload(["p1"], { access: "free" })).rejects.toMatchObject({
            code: QdrantErrorCode.Rejected,
        })
    })
})
