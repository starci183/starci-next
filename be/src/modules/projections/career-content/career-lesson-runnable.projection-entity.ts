import { Column, Entity, PrimaryColumn } from "typeorm"

@Entity({ name: "career_lesson_runnables", schema: "career" })
/**
 * Local copy in the `career` database of the live runnable version of one lesson: its Essentials definition, and the claim checks
 * of its tarballs in the app's object storage.
 */
export class CareerLessonRunnableProjectionEntity {
    /** Id of the lesson; one row per lesson. */
    @PrimaryColumn({ name: "lesson_id", type: "text" })
    lessonId!: string

    /** The content version (the commit) of the live lesson. */
    @Column({ name: "version", type: "text" })
    version!: string

    /** The Essentials definition the relay runs, or null when the stored document is not a JSON object. */
    @Column({ name: "essential", type: "jsonb", nullable: true })
    essential!: Record<string, unknown> | null

    /** The object key of the `source/` tarball, or null when the lesson ships none. */
    @Column({ name: "source_key", type: "text", nullable: true })
    sourceKey!: string | null

    /** The lowercase hex SHA-256 of the source tarball, or null. */
    @Column({ name: "source_sha256", type: "text", nullable: true })
    sourceSha256!: string | null

    /** The size of the source tarball in bytes, or null. */
    @Column({ name: "source_size", type: "integer", nullable: true })
    sourceSize!: number | null

    /** The object key of the bug-pack tarball (`bugs/source/`), or null when the lesson ships none. */
    @Column({ name: "bugs_key", type: "text", nullable: true })
    bugsKey!: string | null

    /** The lowercase hex SHA-256 of the bug-pack tarball, or null. */
    @Column({ name: "bugs_sha256", type: "text", nullable: true })
    bugsSha256!: string | null

    /** The size of the bug-pack tarball in bytes, or null. */
    @Column({ name: "bugs_size", type: "integer", nullable: true })
    bugsSize!: number | null

    /** Id of the `learning.lesson-runnable-published` event that last wrote this row. */
    @Column({ name: "source_event_id", type: "uuid" })
    sourceEventId!: string

    /** When this row was last written, taken from the clock. */
    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
