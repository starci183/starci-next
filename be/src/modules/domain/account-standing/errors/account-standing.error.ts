import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the account-standing capability. */
export enum AccountStandingErrorCode {
    /** The app does not open the identity database (`IDENTITY_DB_URL` is not declared), so there are no accounts to announce. */
    IdentityDatabaseMissing = "ACCOUNT_STANDING_IDENTITY_DATABASE_MISSING",
}

/** How each account-standing code travels. */
export const ACCOUNT_STANDING_ERROR_KINDS: Record<AccountStandingErrorCode, ErrorKind> = {
    [AccountStandingErrorCode.IdentityDatabaseMissing]: "internal",
}

/** The one error class of the account-standing capability. */
export class AccountStandingError extends DomainError<AccountStandingErrorCode> {}
