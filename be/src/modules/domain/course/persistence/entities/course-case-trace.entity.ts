import { Column, Entity, PrimaryGeneratedColumn, Unique } from "typeorm"

@Entity("course_case_traces")
@Unique("course_case_traces_natural_key", ["learnerId", "lessonId", "caseId"])
/** The timeline of the newest red run of one case for one learner: one row, replaced by a newer run, never grown. */
export class CourseCaseTraceEntity {
    /** The learner. */
    @Column({ name: "learner_id", type: "uuid" })
    learnerId!: string

    /** The lesson. */
    @Column({ name: "lesson_id", type: "text" })
    lessonId!: string

    /** The case. */
    @Column({ name: "case_id", type: "text" })
    caseId!: string

    /** When the run ran on the machine: the `ranAt` of its `case.result`. */
    @Column({ name: "ran_at", type: "timestamptz" })
    ranAt!: Date

    /** The events, a JSON array of at most a hundred. */
    @Column({ name: "events", type: "jsonb" })
    events!: Array<unknown>

    /** When the relay stored it. */
    @Column({ name: "created_at", type: "timestamptz" })
    createdAt!: Date

    /** The surrogate key; the former key is the unique `<table>_natural_key`. */
    @PrimaryGeneratedColumn("uuid", { name: "id" })
    id!: string
}
