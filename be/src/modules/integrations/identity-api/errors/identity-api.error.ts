import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the identity-api integration. */
export enum IdentityApiErrorCode {
    /** identity-api could not be reached, or answered something that is not what was asked. */
    Unavailable = "IDENTITY_API_UNAVAILABLE",
    /** identity-api refused the access token. */
    Unauthenticated = "IDENTITY_API_UNAUTHENTICATED",
    /** identity-api holds the account and it is disabled. */
    AccountDisabled = "IDENTITY_API_ACCOUNT_DISABLED",
}

/** How each identity-api code travels. */
export const IDENTITY_API_ERROR_KINDS: Record<IdentityApiErrorCode, ErrorKind> = {
    [IdentityApiErrorCode.Unavailable]: "unavailable",
    [IdentityApiErrorCode.Unauthenticated]: "unauthenticated",
    [IdentityApiErrorCode.AccountDisabled]: "forbidden",
}

/** The one error class of the identity-api integration. */
export class IdentityApiError extends DomainError<IdentityApiErrorCode> {}
