import type { ModuleFactory, ProviderToken } from "@starci/test-world"
import type { DynamicModule } from "@nestjs/common"
import {
    MCP_EMBEDDER,
    MCP_PAYLOAD_INDEXES,
    MCP_VECTOR_STORE,
    McpQdrantService,
    McpVectorService,
    type Chunk,
    type McpCorpus,
    type McpEmbedder,
    type McpSemanticHits,
    type McpSyncOutcome,
} from "@modules/domain/mcp"
import { QdrantModule } from "@modules/integrations/qdrant"
import { Secret } from "@modules/platform/config"
import { HTTP_CLIENT, HttpModule, type HttpClient } from "@modules/platform/http"

/** The logical collection of the MCP index world and the size of its vectors. */
const MCP_WORLD_COLLECTION = "mcp-world-vectors"
const MCP_WORLD_DIMENSIONS = 3

/** The embedder of the world: a fixed 3-value unit vector per text, and a count of every text it was asked to embed. */
export class CountingEmbedder implements McpEmbedder {
    readonly isConfigured = true
    readonly model = "world-embedder/3"
    /** How many texts were embedded since the spec last read it. */
    embedded = 0

    /** One vector per text in order; the same text always gets the same vector. */
    embed(texts: ReadonlyArray<string>): Promise<ReadonlyArray<ReadonlyArray<number>>> {
        this.embedded += texts.length
        return Promise.resolve(texts.map((text) => vectorOf(text)))
    }
}

/** A unit vector drawn from the characters of the text, so different texts point apart. */
const vectorOf = (text: string): ReadonlyArray<number> => {
    const sums = [1, 1, 1]
    for (const [position, character] of [...text].entries()) {
        const at = position % MCP_WORLD_DIMENSIONS
        sums[at] = (sums[at] ?? 0) + (character.codePointAt(0) ?? 0)
    }
    const length = Math.hypot(...sums)
    return sums.map((value) => value / length)
}

/** Where the world's Qdrant collection is, so a spec can lose it the way a lost volume does. */
export class McpWorldCollection {
    constructor(
        private readonly http: HttpClient,
        private readonly url: string,
        private readonly name: string,
    ) {}

    /** Drops the collection with every point in it, the Postgres rows staying, and answers Qdrant's status. */
    async drop(): Promise<number> {
        const answer = await this.http.request({
            correlationId: "mcp-world-drop-collection",
            method: "DELETE",
            url: `${this.url}/collections/${this.name}`,
            timeoutMs: 5000,
        })
        return answer.status
    }
}

class McpIndexWorldModule {}

/** The semantic index as the cli's `mcp reindex` runs it: the real Qdrant store over the core database, and the counting embedder. */
export const mcpIndexModules: ReadonlyArray<ModuleFactory> = [
    () => HttpModule.register({ isGlobal: true }),
    (w): DynamicModule => ({
        module: McpIndexWorldModule,
        imports: [
            QdrantModule.register({
                isGlobal: false,
                url: w.qdrant.url,
                apiKey: new Secret(""),
                timeoutMs: 5000,
                collection: w.qdrant.collection(MCP_WORLD_COLLECTION),
                dimensions: MCP_WORLD_DIMENSIONS,
                payloadIndexes: MCP_PAYLOAD_INDEXES,
            }),
        ],
        providers: [
            CountingEmbedder,
            { provide: MCP_EMBEDDER, useExisting: CountingEmbedder },
            { provide: MCP_VECTOR_STORE, useClass: McpQdrantService },
            McpVectorService,
            {
                provide: McpWorldCollection,
                inject: [HTTP_CLIENT],
                useFactory: (http: HttpClient) => new McpWorldCollection(http, w.qdrant.url, w.qdrant.collection(MCP_WORLD_COLLECTION)),
            },
        ],
        exports: [CountingEmbedder, McpVectorService, McpWorldCollection],
    }),
]

/** What a helper needs of a `{ modules }` world. */
interface ResolvesProviders {
    resolve<TProvider>(token: ProviderToken<TProvider>): TProvider
}

/** The harness guides of one locale, as `mcp reindex` syncs them: free for everyone. */
export const harnessCorpus: McpCorpus = {
    scope: { kind: "harness", sourceId: "harness", locale: "en" },
    access: "free",
    readable: ["free"],
}

/** Made-up guide chunks of one spec, each its own text. */
export const guideChunks = (spec: string, count: number): ReadonlyArray<Chunk> =>
    Array.from({ length: count }, (_, index) => ({
        path: `guides/${spec}-${String(index)}.md`,
        line: 1,
        text: `${spec} guide ${String(index)}: how the outbox relay hands one event on, step ${String(index)}.`,
    }))

/** The semantic answer of the corpus to a question, or null when it fell back to keywords. */
export const searchOf = (
    world: ResolvesProviders,
    chunks: ReadonlyArray<Chunk>,
    query: string,
): Promise<McpSemanticHits> =>
    world.resolve(McpVectorService).search(harnessCorpus, chunks, query)

/** The batch job of the corpus, as `mcp reindex` runs it for each corpus (it prunes). */
export const reindexOf = (world: ResolvesProviders, chunks: ReadonlyArray<Chunk>): Promise<McpSyncOutcome> =>
    world.resolve(McpVectorService).sync(harnessCorpus, chunks, true)
