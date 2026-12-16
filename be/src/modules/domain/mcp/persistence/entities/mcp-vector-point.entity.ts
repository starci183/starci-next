import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity("mcp_vector_points")
/** One indexed MCP chunk point tracked in Postgres alongside its Qdrant point id. */
export class McpVectorPointEntity {
    /** Deterministic point UUID matching Qdrant. */
    @Column({ name: "point_id", type: "uuid" })
    pointId!: string

    /** Corpus kind (`lesson`, `code`, `harness`). */
    @Column({ name: "kind", type: "text" })
    kind!: string

    /** Source identifier (lesson id or tool/locale key). */
    @Column({ name: "source_id", type: "text" })
    sourceId!: string

    /** Locale of the indexed chunk. */
    @Column({ name: "locale", type: "text" })
    locale!: string

    /** Content hash of the chunk. */
    @Column({ name: "content_hash", type: "text" })
    contentHash!: string

    /** Optional lesson part label. */
    @Column({ name: "part", type: "text", nullable: true })
    part!: string | null

    /** Access class (`free` or `premium`). */
    @Column({ name: "access", type: "text" })
    access!: string

    /** When the point was synced to Qdrant, or null while pending. */
    @Column({ name: "synced_at", type: "timestamptz", nullable: true })
    syncedAt!: Date | null

    /** Surrogate row key. */
    @PrimaryGeneratedColumn("uuid", { name: "id" })
    id!: string
}
