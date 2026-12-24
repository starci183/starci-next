import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Token of the port that tells whether an account the app does not hold is disabled. */
export const DISABLED_ACCOUNTS: unique symbol = Symbol("domain.identity.disabled-accounts")

/** Injects the disabled accounts port. Parameter type: DisabledAccountsPort. */
export const InjectDisabledAccounts = (): TypedParameterDecorator<DisabledAccountsPort> =>
    injector<DisabledAccountsPort>(DISABLED_ACCOUNTS)

/** Tells whether an account is disabled, in a service that only verifies tokens: from its own copy of what identity announced. */
export interface DisabledAccountsPort {
    /** True while the account is disabled; a ban with an end is over by itself at that instant. */
    getIsDisabled(accountId: string): Promise<boolean>
}
