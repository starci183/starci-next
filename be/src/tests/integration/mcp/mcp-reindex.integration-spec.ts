import {
    CountingEmbedder,
    guideChunks,
    mcpIndexModules,
    McpWorldCollection,
    reindexOf,
    searchOf,
} from "../../world/mcp-index-world.options"
import { useTestWorld } from "../../world/use-test-world"

/** The chunks of one corpus in these specs. */
const CHUNKS = 5

/**
 * The reindex of the semantic index (integration): `mcp reindex` over the real Qdrant and the core database. It is the declared
 * rebuild of the qdrant volume (application-stacks.yaml, derived: qdrant), so a collection lost while the Postgres rows stay is
 * built again by the next run, and a run over an index that holds everything embeds nothing.
 */
describe("the reindex of the semantic index (integration)", () => {
    const world = useTestWorld({ modules: mcpIndexModules })
    const embedder = (): CountingEmbedder => world.resolve(CountingEmbedder)

    beforeEach(async () => {
        await world.infra.qdrant.restore()
        embedder().embedded = 0
    })

    it("mcp-reindex/second-run: a run over an index that holds every chunk embeds nothing and keeps every chunk", async () => {
        const chunks = guideChunks("second-run", CHUNKS)
        await reindexOf(world, chunks)
        embedder().embedded = 0

        const again = await reindexOf(world, chunks)

        expect(again).toMatchObject({ chunks: CHUNKS, embedded: 0, restored: 0, reused: CHUNKS, pruned: 0 })
        expect(embedder().embedded).toBe(0)
    })

    it("mcp-reindex/lost-collection: a collection lost while its rows stay is built again, and searched again", async () => {
        const chunks = guideChunks("lost-collection", CHUNKS)
        await reindexOf(world, chunks)
        expect(await world.resolve(McpWorldCollection).drop()).toBe(200)
        embedder().embedded = 0

        const rebuilt = await reindexOf(world, chunks)

        expect(rebuilt).toMatchObject({ chunks: CHUNKS, embedded: CHUNKS, restored: CHUNKS, reused: 0 })
        expect(embedder().embedded).toBe(CHUNKS)
        const hits = await searchOf(world, chunks, "how does the outbox relay hand an event on")
        expect(hits?.length).toBe(CHUNKS)
        embedder().embedded = 0
        expect(await reindexOf(world, chunks)).toMatchObject({ embedded: 0, restored: 0, reused: CHUNKS })
        expect(embedder().embedded).toBe(0)
    })
})
