import { Column, Entity, PrimaryColumn } from "typeorm"

@Entity({ schema: "identity", name: "account_disabled_announcements" })
/** What identity last announced about an account that is or was disabled. */
export class AccountDisabledAnnouncementEntity {
    /** The account. */
    @PrimaryColumn({ name: "account_id", type: "uuid" })
    accountId!: string

    /** The number of the last announcement of the account, from 1. */
    @Column({ name: "revision", type: "integer" })
    revision!: number

    /** Whether the account was announced as disabled. */
    @Column({ name: "disabled", type: "boolean" })
    disabled!: boolean

    /** The announced end of the ban, or null when it has none. */
    @Column({ name: "disabled_until", type: "timestamptz", nullable: true })
    disabledUntil!: Date | null

    /** When it was announced. */
    @Column({ name: "announced_at", type: "timestamptz" })
    announcedAt!: Date
}
