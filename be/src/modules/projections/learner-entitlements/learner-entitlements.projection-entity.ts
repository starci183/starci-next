import { Column, Entity, PrimaryGeneratedColumn, Unique } from "typeorm"

@Entity({ name: "learner_entitlement_projections", schema: "public" })
@Unique("learner_entitlement_projections_natural_key", ["learnerId"])
/** Local read-model row of a learner's active entitlement in the `core` database. */
export class LearnerEntitlementsProjectionEntity {
    @PrimaryGeneratedColumn("uuid", { name: "id" })
    id!: string

    @Column({ name: "learner_id", type: "uuid" })
    learnerId!: string

    @Column({ name: "premium_until", type: "timestamptz" })
    premiumUntil!: Date

    @Column({ name: "source_event_id", type: "uuid", nullable: true })
    sourceEventId!: string | null

    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
