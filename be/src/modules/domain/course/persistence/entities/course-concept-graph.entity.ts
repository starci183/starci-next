import { Column, Entity, PrimaryGeneratedColumn, Unique } from "typeorm"

@Entity("course_concept_graphs")
@Unique("course_concept_graphs_natural_key", ["graphId", "version"])
/** One version of the Essentials concept graph record (seed set essentials-concept-graph): the graph as json, its content hash and whether it is the live one. */
export class CourseConceptGraphEntity {
    /** The graph key: `essentials`, the one graph of the catalog. */
    @Column({ name: "graph_id", type: "text" })
    graphId!: string

    /** The version label: the head of the content hash. */
    @Column({ name: "version", type: "text" })
    version!: string

    /** The SHA-256 (hex) of the canonical record. */
    @Column({ name: "content_hash", type: "text" })
    contentHash!: string

    /** The concept graph record. */
    @Column({ name: "record", type: "jsonb" })
    record!: Record<string, unknown>

    /** True for the live version. */
    @Column({ name: "published", type: "boolean" })
    published!: boolean

    /** When the version was stored. */
    @Column({ name: "created_at", type: "timestamptz" })
    createdAt!: Date

    /** The surrogate key; the former key is the unique `<table>_natural_key`. */
    @PrimaryGeneratedColumn("uuid", { name: "id" })
    id!: string
}
