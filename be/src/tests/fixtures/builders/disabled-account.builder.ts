/** The account every disabled account row of the fixtures is about. */
export const DISABLED_ACCOUNT_ID: string = "11111111-1111-4111-8111-111111111111"

/** What a service's own copy holds of an announced account. */
export interface DisabledAccountFields {
    readonly accountId: string
    readonly revision: number
    readonly disabled: boolean
    readonly disabledUntil: Date | null
}

/** The stored columns of an account disabled without an end by its third announcement, with what a case changes. */
export const disabledAccountFields = (overrides: Partial<DisabledAccountFields> = {}): DisabledAccountFields => ({
    accountId: DISABLED_ACCOUNT_ID,
    revision: 3,
    disabled: true,
    disabledUntil: null,
    ...overrides,
})
