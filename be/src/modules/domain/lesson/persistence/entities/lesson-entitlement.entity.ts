import { Column, Entity, PrimaryGeneratedColumn, Unique } from "typeorm"

@Entity({ name: "learner_entitlement_projections", schema: "public" })
@Unique("learner_entitlement_projections_natural_key", ["learnerId"])
/** Read-model row of a learner's active entitlement in the `core` database. */
export class LessonEntitlementEntity {
    /** Generated uuid of the projection row. */
    @PrimaryGeneratedColumn("uuid", { name: "id" })
    id!: string

    /** Learner whose premium access this row projects. */
    @Column({ name: "learner_id", type: "uuid" })
    learnerId!: string

    /** When the learner's premium access ends, stored with its time zone. */
    @Column({ name: "premium_until", type: "timestamptz" })
    premiumUntil!: Date
}
