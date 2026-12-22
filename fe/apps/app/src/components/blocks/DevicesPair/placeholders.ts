import type { DeviceRow, TokenRow } from "@/modules/types"

/** The fake device list with the geometry of a settled one. */
export const PAIRED_DEVICES_PLACEHOLDER: ReadonlyArray<DeviceRow> = [1, 2].map((index) => ({
    id: `placeholder-${index}`,
    name: " ".repeat(14),
    detail: " ".repeat(30),
    isOnline: false,
    isRevoking: false,
}))

/** The fake token list with the geometry of a settled one. */
export const TOKENS_PLACEHOLDER: ReadonlyArray<TokenRow> = [1, 2].map((index) => ({
    id: `placeholder-${index}`,
    name: " ".repeat(14),
    detail: " ".repeat(30),
    isRevoking: false,
}))
