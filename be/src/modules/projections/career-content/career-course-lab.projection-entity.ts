import { Column, Entity, PrimaryColumn } from "typeorm"

@Entity({ name: "career_course_labs", schema: "career" })
/**
 * Local copy in the `career` database of the live lab of one lesson of a course: its contract, and the claim checks of its files in the
 * app's object storage. A withdrawn lab keeps its row, without a contract.
 */
export class CareerCourseLabProjectionEntity {
    /** Id of the course. */
    @PrimaryColumn({ name: "course_id", type: "text" })
    courseId!: string

    /** Id of the lesson. */
    @PrimaryColumn({ name: "lesson_id", type: "text" })
    lessonId!: string

    /** The number of the announcement this row holds; a lower one that arrives later changes nothing. */
    @Column({ name: "revision", type: "integer" })
    revision!: number

    /** True when the lab needs no Premium. */
    @Column({ name: "is_free", type: "boolean" })
    isFree!: boolean

    /** The lab contract the relay signs manifests from, or null when the lab was withdrawn. */
    @Column({ name: "contract", type: "jsonb", nullable: true })
    contract!: Record<string, unknown> | null

    /** The object key of the files the learner starts from, or null. */
    @Column({ name: "bugs_key", type: "text", nullable: true })
    bugsKey!: string | null

    /** The lowercase hex SHA-256 of that object, or null. */
    @Column({ name: "bugs_sha256", type: "text", nullable: true })
    bugsSha256!: string | null

    /** The size of that object in bytes, or null. */
    @Column({ name: "bugs_size", type: "integer", nullable: true })
    bugsSize!: number | null

    /** The object key of the NestJS version, or null when the lab ships none. */
    @Column({ name: "nestjs_key", type: "text", nullable: true })
    nestjsKey!: string | null

    /** The lowercase hex SHA-256 of that object, or null. */
    @Column({ name: "nestjs_sha256", type: "text", nullable: true })
    nestjsSha256!: string | null

    /** The size of that object in bytes, or null. */
    @Column({ name: "nestjs_size", type: "integer", nullable: true })
    nestjsSize!: number | null

    /** The object key of the hidden grading files, or null; only the grading manifest of a submission reads them. */
    @Column({ name: "hidden_key", type: "text", nullable: true })
    hiddenKey!: string | null

    /** The lowercase hex SHA-256 of that object, or null. */
    @Column({ name: "hidden_sha256", type: "text", nullable: true })
    hiddenSha256!: string | null

    /** The size of that object in bytes, or null. */
    @Column({ name: "hidden_size", type: "integer", nullable: true })
    hiddenSize!: number | null

    /** Id of the `learning.course-lab-published` event that last wrote this row. */
    @Column({ name: "source_event_id", type: "uuid" })
    sourceEventId!: string

    /** When this row was last written, taken from the clock. */
    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
