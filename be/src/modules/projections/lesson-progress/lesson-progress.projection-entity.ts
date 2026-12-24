import { Column, Entity, PrimaryColumn } from "typeorm"

@Entity({ name: "career_lesson_progress_projections", schema: "career" })
/** Local read-model row of one learning outcome a learner proved, in the `career` database. */
export class LessonProgressProjectionEntity {
    /** Id of the learner. */
    @PrimaryColumn({ name: "learner_id", type: "uuid" })
    learnerId!: string

    /** Id of the lesson. */
    @PrimaryColumn({ name: "lesson_id", type: "text" })
    lessonId!: string

    /** Id of the outcome within the lesson. */
    @PrimaryColumn({ name: "outcome_id", type: "text" })
    outcomeId!: string

    /** The highest proved level any event stated. */
    @Column({ name: "proved", type: "smallint" })
    proved!: number

    /** Id of the `learning.lesson-progress-changed` event that last raised this row. */
    @Column({ name: "source_event_id", type: "uuid" })
    sourceEventId!: string

    /** When this row was last written, taken from the clock. */
    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
