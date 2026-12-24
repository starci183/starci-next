import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager } from "@starci/jest-preset"
import { VECTOR_INDEX, type VectorIndex } from "@modules/integrations/qdrant"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { McpQdrantService, pointIdOf } from "./mcp-qdrant.service"
import type { McpScope } from "./mcp-vector-store.port"
import { McpVectorPointEntity } from "./persistence/entities/mcp-vector-point.entity"

const SCOPE: McpScope = { kind: "lesson", sourceId: "outbox", locale: "en" }
const NOW = new Date("2026-11-17T02:00:00.000Z")

const build = async () => {
    const pointId = pointIdOf(SCOPE, "h1")
    const em = mockEntityManager({
        find: [
            McpVectorPointEntity,
            [
                Object.assign(new McpVectorPointEntity(), {
                    pointId,
                    contentHash: "h1",
                    access: "free",
                }),
            ],
        ],
        upsert: [McpVectorPointEntity, {}],
        update: [McpVectorPointEntity, { affected: 1 }],
        delete: [McpVectorPointEntity, { affected: 1 }],
    })
    const index = mock<VectorIndex>()
    index.ensure.mockResolvedValue()
    index.upsert.mockResolvedValue()
    index.search.mockResolvedValue([{ pointId, score: 0.9 }])
    index.remove.mockResolvedValue()
    index.present.mockResolvedValue(new Set([pointId]))
    const moduleRef = await Test.createTestingModule({
        providers: [
            McpQdrantService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: VECTOR_INDEX, useValue: index },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { store: moduleRef.get(McpQdrantService), em, index }
}

describe("McpQdrantVectorStore", () => {
    it("writes pending rows, upserts points to Qdrant and marks them synced", async () => {
        const { store, em, index } = await build()

        await store.put(SCOPE, [{ hash: "h1", part: "1-essential", vector: [0.1, 0.2] }], "free")

        expect(em.upsert).toHaveBeenCalledTimes(1)
        expect(index.upsert).toHaveBeenCalledTimes(1)
        expect(em.update).toHaveBeenCalledWith(McpVectorPointEntity, expect.anything(), { syncedAt: NOW })
    })

    it("maps Qdrant search hits back to hashes and prunes stale rows", async () => {
        const { store, em, index } = await build()

        const hits = await store.nearest(SCOPE, [0.1, 0.2], 5, ["free"], null)
        expect(hits).toEqual([{ hash: "h1", score: 0.9 }])

        const removed = await store.prune(SCOPE, ["other"])
        expect(removed).toBe(1)
        expect(index.remove).toHaveBeenCalledTimes(1)
        expect(em.delete).toHaveBeenCalledTimes(1)
    })

    it("answers the stored chunks from the rows for a search, and from Qdrant itself for the batch job", async () => {
        const { store, index } = await build()

        expect(await store.known(SCOPE, ["h1"])).toEqual(new Map([["h1", "free"]]))
        expect(index.present).not.toHaveBeenCalled()

        expect(await store.held(SCOPE, ["h1"])).toEqual({ held: new Map([["h1", "free"]]), lost: 0 })
        index.present.mockResolvedValueOnce(new Set())
        expect(await store.held(SCOPE, ["h1"])).toEqual({ held: new Map(), lost: 1 })
        // the batch job prepares the collection anew each time, so one lost with its volume is created before it is read
        expect(index.ensure).toHaveBeenCalledTimes(2)
    })
})
