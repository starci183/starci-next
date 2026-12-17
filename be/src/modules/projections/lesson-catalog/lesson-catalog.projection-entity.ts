import { Column, Entity, PrimaryGeneratedColumn, Unique } from "typeorm"
import type { LessonCatalogStatus } from "@modules/events/learning"

@Entity({ name: "lesson_catalog_projections", schema: "career" })
@Unique("lesson_catalog_projections_natural_key", ["lessonId"])
/** Local read-model row of lesson catalog metadata in the `career` database. */
export class LessonCatalogProjectionEntity {
    @PrimaryGeneratedColumn("uuid", { name: "id" })
    id!: string

    @Column({ name: "lesson_id", type: "text" })
    lessonId!: string

    @Column({ name: "version", type: "text" })
    version!: string

    @Column({ name: "topic", type: "text" })
    topic!: string

    @Column({ name: "category", type: "text" })
    category!: string

    @Column({ name: "difficulty", type: "varchar", length: 16 })
    difficulty!: string

    @Column({ name: "titles", type: "jsonb", default: {} })
    titles!: Readonly<Record<string, string>>

    @Column({ name: "status", type: "varchar", length: 16, default: "published" })
    status!: LessonCatalogStatus

    @Column({ name: "source_event_id", type: "uuid", nullable: true })
    sourceEventId!: string | null

    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
