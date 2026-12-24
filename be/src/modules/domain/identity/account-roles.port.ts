import { SetMetadata } from "@nestjs/common"
import { injector, type DoorDecorator, type TypedParameterDecorator } from "@modules/platform/composition"

/** Metadata key of `@ReadsAccountRoles`. */
export const ACCOUNT_ROLES_KEY: unique symbol = Symbol("domain.identity.account-roles")

/**
 * Marks a door that decides by the caller's account roles. An app that holds the accounts reads them for every door anyway; an app
 * that only verifies tokens asks the reader for them on these doors alone, so no other door depends on the identity service.
 */
export const ReadsAccountRoles = (): DoorDecorator => SetMetadata(ACCOUNT_ROLES_KEY, true)

/** Token of the port that reads the roles of an account the app does not hold. */
export const ACCOUNT_ROLES_READER: unique symbol = Symbol("domain.identity.account-roles-reader")

/** Injects the account roles reader. Parameter type: AccountRolesReader. */
export const InjectAccountRolesReader = (): TypedParameterDecorator<AccountRolesReader> =>
    injector<AccountRolesReader>(ACCOUNT_ROLES_READER)

/** Reads the roles of an account from the service that holds it. */
export interface AccountRolesReader {
    /**
     * The roles the account of this verified access token holds now. A refused account or an unreachable service throws an
     * IdentityError; it never answers an empty list in place of a failure.
     */
    rolesOf(accessToken: string): Promise<ReadonlyArray<string>>
}
