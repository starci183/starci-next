import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Token of the disabled-accounts port consumed by the relay capability. */
export const RELAY_DISABLED_ACCOUNTS: unique symbol = Symbol("domain.relay.disabled-accounts")

/** Whether an account is disabled, as the relay asks it before it admits a device; the app binds the copy of its own database. */
export interface RelayDisabledAccountsPort {
    /** Resolves true while the account is disabled. */
    getIsDisabled(accountId: string): Promise<boolean>
}

/** Injects the relay disabled-accounts port. */
export const InjectRelayDisabledAccounts = (): TypedParameterDecorator<RelayDisabledAccountsPort> =>
    injector<RelayDisabledAccountsPort>(RELAY_DISABLED_ACCOUNTS)
