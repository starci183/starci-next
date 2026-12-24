import type { AccountDisabledPayload } from "./identity-account-disabled.event"

/** Input for recording one announcement of an account in a service's own copy. */
export interface RecomputeDisabledAccountParams {
    /** The announcement. */
    readonly payload: AccountDisabledPayload
    /** Id of the event that carried it. */
    readonly sourceEventId: string
}

/** What a copy holds of an account: the announcement it keeps and when the ban ends. */
export interface DisabledAccountStanding {
    /** The revision of the announcement held; the highest one wins. */
    readonly revision: number
    /** True when that announcement disabled the account, false when it stood again. */
    readonly disabled: boolean
    /** The instant the ban ends by itself, or null when it has no end. */
    readonly disabledUntil: Date | null
}

/** The announcement a copy holds of an account, or null when it never heard of the account. */
export type HeldDisabledAccount = DisabledAccountStanding | null

/** The row a copy writes for an announcement, stamped with the clock's now. */
export interface DisabledAccountCopyRow extends DisabledAccountStanding {
    /** Id of the account. */
    readonly accountId: string
    /** Id of the event that carried the announcement. */
    readonly sourceEventId: string
    /** When the copy wrote the row. */
    readonly updatedAt: Date
}

/** True when the arriving announcement is newer than the one the copy holds; announcements arrive in any order and more than once. */
export const isNewerAnnouncement = (held: HeldDisabledAccount, revision: number): boolean =>
    held === null || held.revision < revision

/** The row a copy keeps for an announcement. */
export const disabledAccountRowOf = (params: RecomputeDisabledAccountParams, now: Date): DisabledAccountCopyRow => ({
    accountId: params.payload.accountId,
    revision: params.payload.revision,
    disabled: params.payload.disabled,
    disabledUntil: params.payload.disabledUntil === null ? null : new Date(params.payload.disabledUntil),
    sourceEventId: params.sourceEventId,
    updatedAt: now,
})

/** True while the account is disabled; a ban with an end is over by itself at that instant, and an account never announced stands. */
export const isDisabledAt = (held: HeldDisabledAccount, now: Date): boolean => {
    if (!held?.disabled) return false
    return held.disabledUntil === null || held.disabledUntil.getTime() > now.getTime()
}
