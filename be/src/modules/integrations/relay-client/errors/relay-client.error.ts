import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the relay client integration. */
export enum RelayClientErrorCode {
    /** A path in a hidden file or archive escaped the target checkout folder. */
    UnsafePath = "RELAY_CLIENT_UNSAFE_PATH",
}

/** How each relay client code travels. */
export const RELAY_CLIENT_ERROR_KINDS: Record<RelayClientErrorCode, ErrorKind> = {
    [RelayClientErrorCode.UnsafePath]: "invalid",
}

/** The one error class of the relay client integration. */
export class RelayClientError extends DomainError<RelayClientErrorCode> {}
