import { Column, Entity, PrimaryColumn } from "typeorm"

@Entity("course_lab_announcements")
/** What learning last told the other services about the lab of one lesson of a course; it decides whether there is news and numbers it. */
export class CourseLabAnnouncementEntity {
    /** The course id. */
    @PrimaryColumn({ name: "course_id", type: "text" })
    courseId!: string

    /** The lesson id. */
    @PrimaryColumn({ name: "lesson_id", type: "text" })
    lessonId!: string

    /** The number of the last announcement, from 1. */
    @Column({ name: "revision", type: "integer" })
    revision!: number

    /** The SHA-256 (hex) of what was announced, or null when the last announcement withdrew the lab. */
    @Column({ name: "content_hash", type: "text", nullable: true })
    contentHash!: string | null

    /** When it was announced, taken from the clock. */
    @Column({ name: "announced_at", type: "timestamptz" })
    announcedAt!: Date
}
