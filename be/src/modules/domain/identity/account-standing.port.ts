import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { IdentityPrincipal, OptionalTokenEmail } from "./identity.contracts"

/** Port of the app guard: who the account behind a verified access token is now. */
export interface AccountStanding {
    /** Answers the caller, or refuses an account that does not stand, as far as the app can know it. */
    standing(userId: string, tokenEmail: OptionalTokenEmail): Promise<IdentityPrincipal>
}

/** Token of the account standing the app guard asks; every app binds one, so a guard with none does not start. */
export const ACCOUNT_STANDING: unique symbol = Symbol("domain.identity.account-standing")

/** Injects the account standing. Parameter type: AccountStanding. */
export const InjectAccountStanding = (): TypedParameterDecorator<AccountStanding> =>
    injector<AccountStanding>(ACCOUNT_STANDING)
