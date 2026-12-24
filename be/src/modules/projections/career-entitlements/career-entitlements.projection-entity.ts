import { Column, Entity, PrimaryColumn } from "typeorm"

@Entity({ name: "career_entitlement_projections", schema: "career" })
/** Local read-model row of a learner's Premium window in the `career` database, keyed by the learner. */
export class CareerEntitlementsProjectionEntity {
    /** Id of the learner; one row per learner. */
    @PrimaryColumn({ name: "learner_id", type: "uuid" })
    learnerId!: string

    /** Instant the learner's Premium ends; a lifetime grant stores the year 9999. */
    @Column({ name: "premium_until", type: "timestamptz" })
    premiumUntil!: Date

    /** Id of the `commerce.entitlement-*` event that last wrote this row. */
    @Column({ name: "source_event_id", type: "uuid" })
    sourceEventId!: string

    /** Commerce's instant of the change this row holds; an older change never overwrites it. Null for a row no ordered event wrote. */
    @Column({ name: "source_changed_at", type: "timestamptz", nullable: true })
    sourceChangedAt!: Date | null

    /** When this row was last written, taken from the clock. */
    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
