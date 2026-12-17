import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the seed integration. */
export enum SeedErrorCode {
    /** A mirror import that writes is not supported; mirror is dry-run only. */
    MirrorNotSupported = "SEED_MIRROR_NOT_SUPPORTED",
    /** An incoming record belongs to a set no capability holds. */
    SetNotHeld = "SEED_SET_NOT_HELD",
}

/** How each seed code travels. */
export const SEED_ERROR_KINDS: Record<SeedErrorCode, ErrorKind> = {
    [SeedErrorCode.MirrorNotSupported]: "invalid",
    [SeedErrorCode.SetNotHeld]: "invalid",
}

/** The one error class of the seed integration. */
export class SeedError extends DomainError<SeedErrorCode> {}
