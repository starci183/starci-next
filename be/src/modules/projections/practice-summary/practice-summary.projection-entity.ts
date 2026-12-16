import { Column, Entity, PrimaryGeneratedColumn, Unique } from "typeorm"
import type { PracticePatternSummary } from "@modules/events/learning"

@Entity({ name: "practice_summary_projections", schema: "career" })
@Unique("practice_summary_projections_natural_key", ["learnerId"])
/** Local read-model row of a learner's practice summary in the `career` database. */
export class PracticeSummaryProjectionEntity {
    @PrimaryGeneratedColumn("uuid", { name: "id" })
    id!: string

    @Column({ name: "learner_id", type: "uuid" })
    learnerId!: string

    @Column({ name: "solved_count", type: "integer", default: 0 })
    solvedCount!: number

    @Column({ name: "accepted_submissions", type: "integer", default: 0 })
    acceptedSubmissions!: number

    @Column({ name: "patterns", type: "jsonb", default: {} })
    patterns!: Readonly<Record<string, PracticePatternSummary>>

    @Column({ name: "last_submission_at", type: "timestamptz", nullable: true })
    lastSubmissionAt!: Date | null

    @Column({ name: "source_event_id", type: "uuid", nullable: true })
    sourceEventId!: string | null

    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
