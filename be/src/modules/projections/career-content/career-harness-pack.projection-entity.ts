import { Column, Entity, PrimaryColumn } from "typeorm"

@Entity({ name: "career_harness_packs", schema: "career" })
/**
 * Local copy in the `career` database of the live version of one harness item (a build, a doctor pack or a trap): the claim check
 * of its tarball in the app's object storage, and the build record of a build.
 */
export class CareerHarnessPackProjectionEntity {
    /** The kind of the item: `build`, `doctor-pack` or `trap`. */
    @PrimaryColumn({ name: "kind", type: "text" })
    kind!: string

    /** The content key of the item inside its kind. */
    @PrimaryColumn({ name: "content_key", type: "text" })
    contentKey!: string

    /** The content version (the commit) of the live item, the commit a manifest names. */
    @Column({ name: "version", type: "text" })
    version!: string

    /** The object key of the tarball, `sha256/<sha256>`. */
    @Column({ name: "pack_key", type: "text" })
    packKey!: string

    /** The lowercase hex SHA-256 of the tarball. */
    @Column({ name: "pack_sha256", type: "text" })
    packSha256!: string

    /** The size of the tarball in bytes. */
    @Column({ name: "pack_size", type: "integer" })
    packSize!: number

    /** The stored build record of a build (runtime, keys, stages), or null for any other kind. */
    @Column({ name: "build", type: "jsonb", nullable: true })
    build!: Record<string, unknown> | null

    /** Id of the `learning.harness-pack-published` event that last wrote this row. */
    @Column({ name: "source_event_id", type: "uuid" })
    sourceEventId!: string

    /** When this row was last written, taken from the clock. */
    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
