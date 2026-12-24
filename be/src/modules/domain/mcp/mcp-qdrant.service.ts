import { createHash } from "node:crypto"
import { Injectable } from "@nestjs/common"
import { In, IsNull, Not, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectVectorIndex, type VectorIndex } from "@modules/integrations/qdrant"
import {
    scopeKeyOf,
    type McpAccess,
    type McpHeldChunks,
    type McpNearest,
    type McpNearestOnly,
    type McpScope,
    type McpStoredChunk,
    type McpVectorStore,
} from "./mcp-vector-store.port"
import { McpVectorPointEntity } from "./persistence/entities/mcp-vector-point.entity"

/** The payload fields the filters read; the Qdrant module indexes each. */
export const MCP_PAYLOAD_INDEXES: ReadonlyArray<string> = ["kind", "source_id", "locale", "access", "hash"]

/** The most hashes one filtered search names (a corpus is cut to this many chunks). */
const HASHES_MAX = 600

const toAccess = (value: string): McpAccess => (value === "premium" ? "premium" : "free")

/**
 * The id of the point of a chunk: a UUID derived from the scope and the content hash, so writing the same chunk twice is the same
 * point and the Postgres row and the Qdrant point can always be matched without a lookup.
 */
export const pointIdOf = (scope: McpScope, hash: string): string => {
    const bytes = createHash("sha256")
        .update(`${scopeKeyOf(scope)}\u0000${hash}`)
        .digest()
        .subarray(0, 16)
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
    const hex = bytes.toString("hex")
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

@Injectable()
/**
 * The vector store of the MCP semantic search, the way NIVO keeps its brain: a Postgres row per indexed chunk
 * (`mcp_vector_points`: content hash, source, access class, sync time) and one Qdrant point under the row point id carrying only
 * the keywords the filters read. A write is rows first (pending), then the points, then the sync time, so a lost write leaves a
 * pending row the next job writes again; a search runs in Qdrant under a mandatory payload filter (kind, source, locale, the
 * access classes the reader may see, and for a private corpus the hashes of what the reader may read) and the hashes are read
 * back from Postgres. A failure throws and the index falls back to keywords.
 */
export class McpQdrantService implements McpVectorStore {
    readonly isConfigured = true
    private ready: Promise<void> | null = null

    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectVectorIndex() private readonly index: VectorIndex,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** The synced chunks of the scope among the hashes, with their access class, as the rows say. */
    async known(scope: McpScope, hashes: ReadonlyArray<string>): Promise<ReadonlyMap<string, McpAccess>> {
        const rows = await this.syncedRows(scope, hashes)
        return new Map(rows.map((row) => [row.contentHash, toAccess(row.access)]))
    }

    /**
     * The synced chunks whose point Qdrant still holds. The collection is prepared anew first, so one lost with its volume is
     * created empty and every chunk of it counts as lost. The points are read in batches, for the batch job only.
     */
    async held(scope: McpScope, hashes: ReadonlyArray<string>): Promise<McpHeldChunks> {
        this.ready = null
        await this.prepared()
        const rows = await this.syncedRows(scope, hashes)
        const present = await this.index.present(rows.map((row) => row.pointId))
        const kept = rows.filter((row) => present.has(row.pointId))
        return {
            held: new Map(kept.map((row) => [row.contentHash, toAccess(row.access)])),
            lost: rows.length - kept.length,
        }
    }

    /** Writes the chunks: pending rows, then the Qdrant points, then the sync time. */
    async put(scope: McpScope, chunks: ReadonlyArray<McpStoredChunk>, access: McpAccess): Promise<void> {
        if (chunks.length === 0) return
        await this.prepared()
        const ids = chunks.map((chunk) => pointIdOf(scope, chunk.hash))
        await this.entityManager.upsert(
            McpVectorPointEntity,
            chunks.map((chunk, position) => ({
                pointId: ids[position] ?? "",
                kind: scope.kind,
                sourceId: scope.sourceId,
                locale: scope.locale,
                contentHash: chunk.hash,
                part: chunk.part,
                access,
                syncedAt: null,
            })),
            ["kind", "sourceId", "locale", "contentHash"],
        )
        await this.index.upsert(
            chunks.map((chunk, position) => ({
                pointId: ids[position] ?? "",
                vector: chunk.vector,
                payload: {
                    kind: scope.kind,
                    source_id: scope.sourceId,
                    locale: scope.locale,
                    access,
                    hash: chunk.hash,
                    part: chunk.part,
                },
            })),
        )
        await this.entityManager.update(McpVectorPointEntity, { pointId: In(ids) }, { syncedAt: this.clock.now() })
    }

    /** Re-labels the chunks in Postgres and in Qdrant. */
    async retag(scope: McpScope, hashes: ReadonlyArray<string>, access: McpAccess): Promise<void> {
        if (hashes.length === 0) return
        const rows = await this.entityManager.find(McpVectorPointEntity, {
            select: { pointId: true },
            where: {
                kind: scope.kind,
                sourceId: scope.sourceId,
                locale: scope.locale,
                contentHash: In([...hashes]),
            },
            take: LIST_ROWS_MAX,
        })
        if (rows.length === 0) return
        const ids = rows.map((row) => row.pointId)
        await this.entityManager.update(McpVectorPointEntity, { pointId: In(ids) }, { access })
        await this.index.setPayload(ids, { access })
    }

    /** The nearest chunks, found in Qdrant under the payload filter and mapped back to hashes through Postgres. */
    async nearest(
        scope: McpScope,
        vector: ReadonlyArray<number>,
        limit: number,
        readable: ReadonlyArray<McpAccess>,
        only: McpNearestOnly,
    ): Promise<ReadonlyArray<McpNearest>> {
        const must = [
            { key: "kind", any: [scope.kind] },
            { key: "source_id", any: [scope.sourceId] },
            { key: "locale", any: [scope.locale] },
            { key: "access", any: readable },
            ...(only === null ? [] : [{ key: "hash", any: only.slice(0, HASHES_MAX) }]),
        ]
        const matches = await this.index.search(must, vector, limit)
        if (matches.length === 0) return []
        const rows = await this.entityManager.find(McpVectorPointEntity, {
            select: { pointId: true, contentHash: true },
            where: { pointId: In(matches.map((match) => match.pointId)) },
            take: LIST_ROWS_MAX,
        })
        const hashOf = new Map(rows.map((row) => [row.pointId, row.contentHash]))
        return matches.flatMap((match) => {
            const hash = hashOf.get(match.pointId)
            return hash === undefined ? [] : [{ hash, score: match.score }]
        })
    }

    /** Deletes the scope's chunks outside `keep`: the Qdrant points first, then their rows. */
    async prune(scope: McpScope, keep: ReadonlyArray<string>): Promise<number> {
        const all = await this.entityManager.find(McpVectorPointEntity, {
            select: { pointId: true, contentHash: true },
            where: { kind: scope.kind, sourceId: scope.sourceId, locale: scope.locale },
            take: LIST_ROWS_MAX,
        })
        const kept = new Set(keep)
        const ids = all.filter((row) => !kept.has(row.contentHash)).map((row) => row.pointId)
        if (ids.length === 0) return 0
        await this.index.remove(ids)
        await this.entityManager.delete(McpVectorPointEntity, { pointId: In(ids) })
        return ids.length
    }

    /** The rows of the scope among the hashes that were written to Qdrant (their sync time is set). */
    private async syncedRows(scope: McpScope, hashes: ReadonlyArray<string>): Promise<ReadonlyArray<McpVectorPointEntity>> {
        if (hashes.length === 0) return []
        return this.entityManager.find(McpVectorPointEntity, {
            select: { pointId: true, contentHash: true, access: true },
            where: {
                kind: scope.kind,
                sourceId: scope.sourceId,
                locale: scope.locale,
                contentHash: In([...hashes]),
                syncedAt: Not(IsNull()),
            },
            take: LIST_ROWS_MAX,
        })
    }

    /** Prepares the collection once per process; a failure is tried again by the next call. */
    private prepared(): Promise<void> {
        this.ready ??= this.index.ensure().catch((cause: unknown) => {
            this.ready = null
            throw cause
        })
        return this.ready
    }
}
