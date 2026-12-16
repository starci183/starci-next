/** Maximum length of a correlation identity carried across transports. */
const CORRELATION_ID_MAX = 128

/** Matches printable ASCII tokens without whitespace. */
const CORRELATION_ID_PATTERN = /^[\x21-\x7E]+$/

/** True when `value` is a non-empty bounded printable ASCII correlation identity. */
export const isCorrelationId = (value: unknown): value is string =>
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= CORRELATION_ID_MAX &&
    CORRELATION_ID_PATTERN.test(value)
