import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the config capability; each is a boot failure that names the offending key in the params. */
export enum ConfigErrorCode {
    /** A required key is not declared in the environment. */
    KeyMissing = "CONFIG_KEY_MISSING",
    /** A declared key does not parse as the type its reader expects. */
    KeyInvalid = "CONFIG_KEY_INVALID",
    /** A key still holds its stand-in while the other keys of the same service are filled in. */
    KeyPlaceholder = "CONFIG_KEY_PLACEHOLDER",
}

/** How each config code travels. */
export const CONFIG_ERROR_KINDS: Record<ConfigErrorCode, ErrorKind> = {
    [ConfigErrorCode.KeyMissing]: "internal",
    [ConfigErrorCode.KeyInvalid]: "internal",
    [ConfigErrorCode.KeyPlaceholder]: "internal",
}

/** The one error class of the config capability. */
export class ConfigError extends DomainError<ConfigErrorCode> {}
