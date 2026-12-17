import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the entitlement capability. */
export enum EntitlementErrorCode {
    /** The entitlement grant did not return its stored row. */
    EntitlementMissing = "ENTITLEMENT_MISSING",
    /** The development grant of Premium ran outside development. */
    DevGrantDisabled = "ENTITLEMENT_DEV_GRANT_DISABLED",
    /** The entitlement configuration names an unknown essential part. */
    ConfigInvalid = "ENTITLEMENT_CONFIG_INVALID",
}

/** How each entitlement code travels. */
export const ENTITLEMENT_ERROR_KINDS: Record<EntitlementErrorCode, ErrorKind> = {
    [EntitlementErrorCode.EntitlementMissing]: "internal",
    [EntitlementErrorCode.DevGrantDisabled]: "forbidden",
    [EntitlementErrorCode.ConfigInvalid]: "internal",
}

/** The one error class of the entitlement capability. */
export class EntitlementError extends DomainError<EntitlementErrorCode> {}
