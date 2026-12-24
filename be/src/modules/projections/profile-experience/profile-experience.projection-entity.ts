import { Column, Entity, PrimaryColumn } from "typeorm"
import type { ExperienceChangedState, OptionalExperienceChangedPublicLine } from "@modules/events/career"

@Entity({ name: "profile_experience_projections", schema: "identity" })
/** Local read-model row of one signed experience item in the `identity` database, keyed by the item. */
export class ProfileExperienceProjectionEntity {
    /** Id of the item; one row per item. */
    @PrimaryColumn({ name: "item_id", type: "uuid" })
    itemId!: string

    /** Id of the learner the item belongs to. */
    @Column({ name: "learner_id", type: "uuid" })
    learnerId!: string

    /** The revision of the item this row describes; an older fact never replaces it. */
    @Column({ name: "revision", type: "integer" })
    revision!: number

    /** Whether the item stands or was revoked. */
    @Column({ name: "state", type: "text" })
    state!: ExperienceChangedState

    /** The line the public CV shows, or null: the learner hides the item, it is no CV line, or it was revoked. */
    @Column({ name: "public_line", type: "jsonb", nullable: true })
    publicLine!: OptionalExperienceChangedPublicLine

    /** When the public line was signed, or null without one; the order of the CV. */
    @Column({ name: "signed_at", type: "timestamptz", nullable: true })
    signedAt!: Date | null

    /** Id of the `career.experience-changed` event that last wrote this row. */
    @Column({ name: "source_event_id", type: "uuid" })
    sourceEventId!: string

    /** When this row was last written, taken from the clock. */
    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
