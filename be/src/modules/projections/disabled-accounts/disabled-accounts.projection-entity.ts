import { Column, Entity, PrimaryColumn } from "typeorm"

@Entity("disabled_account_projections")
/** A service's own copy of the standing of an account that is or was disabled; an account never announced has no row. */
export class DisabledAccountsProjectionEntity {
    /** The account. */
    @PrimaryColumn({ name: "account_id", type: "uuid" })
    accountId!: string

    /** The number of the announcement this row holds; an older one is never written over it. */
    @Column({ name: "revision", type: "integer" })
    revision!: number

    /** Whether the account is disabled. */
    @Column({ name: "disabled", type: "boolean" })
    disabled!: boolean

    /** The instant the ban ends by itself, or null when it has no end. */
    @Column({ name: "disabled_until", type: "timestamptz", nullable: true })
    disabledUntil!: Date | null

    /** The event that last changed this row. */
    @Column({ name: "source_event_id", type: "uuid" })
    sourceEventId!: string

    /** When this row was last written, taken from the clock. */
    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date
}
