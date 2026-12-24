import type { useFormatter, useTranslations } from "next-intl"
import type { DevicePairing } from "./useDevicePairing"
import type { RelayDeviceAllowance } from "@/hooks/swr"
import type { DeviceRow, DevicesLabels } from "@/modules/types"
import { ApiFailure } from "@/modules/failure"
import { APP_ROUTES } from "@/modules/routes"

/** Why a pairing step did not go through, as the screen words it; each comes from a stable error code, never a status. */
export type PairingIssue = "none" | "codeIncomplete" | "codeNotFound" | "deviceLimit" | "other"

/** The stable relay codes a pairing step answers, by the issue each one is. */
const ISSUE_OF_CODE: Readonly<Record<string, PairingIssue>> = {
    RELAY_CODE_NOT_FOUND: "codeNotFound",
    RELAY_DEVICE_LIMIT: "deviceLimit",
}

/** The issue a failed pairing step is. */
export const pairingIssueOf = (error: unknown): PairingIssue =>
    error instanceof ApiFailure && error.code !== undefined ? (ISSUE_OF_CODE[error.code] ?? "other") : "other"

/** The length of a pairing code without its dash. */
const CODE_LENGTH = 8

/** The code the learner typed in its stored form once it is complete (`XXXX-XXXX`), or undefined while it is not. */
export const completeCodeOf = (typed: string): string | undefined => {
    const compact = typed.toUpperCase().replaceAll(/[^A-Z0-9]/g, "")
    return compact.length === CODE_LENGTH ? `${compact.slice(0, 4)}-${compact.slice(4)}` : undefined
}
/** Translator for the devices namespace. */
export type DevicesTranslate = ReturnType<typeof useTranslations>

/** Date/time formatter for the devices block. */
export type DevicesFormatter = ReturnType<typeof useFormatter>

const NOW = (): Date => new Date()

/** Formats a platform identifier into localized words. */
export const platformWords = (t: DevicesTranslate, platform: string): string =>
    t(`platform.${platform === "windows" || platform === "macos" ? platform : "linux"}`)

/** Maps a pairing issue to user-facing copy. */
export const devicesNoticeOf = (t: DevicesTranslate, pairing: DevicePairing): string => {
    if (pairing.issue === "codeNotFound") return t("error.codeNotFound")
    if (pairing.issue === "deviceLimit") return t("error.deviceLimit")
    if (pairing.issue === "other") return t("error.other")
    return ""
}

/** What is wrong with the typed code, said on its field: no pairing has it, or it is not whole when the learner confirms. */
export const codeProblemOf = (t: DevicesTranslate, pairing: DevicePairing): string | undefined => {
    if (pairing.isCodeUnknown) return t("error.codeNotFound")
    return pairing.issue === "codeIncomplete" ? t("error.codeIncomplete") : undefined
}

/** Converts paired devices into display rows. */
export const pairedDevicesOf = (
    t: DevicesTranslate,
    format: DevicesFormatter,
    dayOf: (iso: string) => string,
    pairing: DevicePairing,
): ReadonlyArray<DeviceRow> =>
    (pairing.devices ?? []).map((device) => {
        const platform = platformWords(t, device.platform)
        const paired = dayOf(device.pairedAt)
        return {
            id: device.id,
            name: device.name,
            detail:
                // A machine connected now says no "seen": the server writes that time only at sign-in, connect and disconnect.
                device.online || device.lastSeenAt === null
                    ? t("pairedAt", { platform, paired })
                    : t("lastSeen", {
                          platform,
                          paired,
                          when: format.relativeTime(new Date(device.lastSeenAt), NOW()),
                      }),
            isOnline: device.online,
            isRevoking: pairing.revokingId === device.id,
        }
    })

/** Whether Premium holds more machines than the learner's plan does. */
export const canUpgrade = (allowance: RelayDeviceAllowance): boolean =>
    allowance.deviceLimit < allowance.premiumDeviceLimit

/**
 * Why no further machine can be paired: the largest plan is full. On the free plan the command stays, since the dialog behind
 * it is the way to Premium, so there is no reason to say.
 */
export const fullReasonOf = (
    t: DevicesTranslate,
    count: number,
    allowance: RelayDeviceAllowance | undefined,
): string | undefined =>
    allowance === undefined || canUpgrade(allowance) || count < allowance.deviceLimit
        ? undefined
        : t("captionFull", { limit: allowance.deviceLimit })

/** The facts under the title: the machines used out of the limit the server states, the plan, and what the CLI does. */
export const metaOf = (
    t: DevicesTranslate,
    count: number | undefined,
    allowance: RelayDeviceAllowance | undefined,
): string =>
    count === undefined || allowance === undefined
        ? t("pageSub")
        : t("metaDevices", {
              count,
              limit: allowance.deviceLimit,
              plan: canUpgrade(allowance) ? t("planFree") : t("planPremium"),
              text: t("pageSub"),
          })

/** The words under the list: how many places are left, and what Premium adds; none until the server said the limits, and none when no place is left (the line under the title says that). */
export const captionOf = (
    t: DevicesTranslate,
    count: number,
    allowance: RelayDeviceAllowance | undefined,
): string | undefined => {
    if (allowance === undefined) return undefined
    const { deviceLimit: limit, premiumDeviceLimit: premium } = allowance
    if (canUpgrade(allowance)) return t("captionFree", { limit, premium })
    return count >= limit ? undefined : t("captionLeft", { left: limit - count, limit })
}

/** The notice of a pairing the plan has no room for, in the limits the server states. */
const limitLabelsOf = (
    t: DevicesTranslate,
    allowance: RelayDeviceAllowance | undefined,
): Pick<DevicesLabels, "limitTitle" | "limitText"> => {
    if (allowance === undefined) return { limitTitle: t("error.deviceLimit"), limitText: undefined }
    const { deviceLimit: limit, premiumDeviceLimit: premium } = allowance
    return canUpgrade(allowance)
        ? { limitTitle: t("limitTitle", { limit }), limitText: t("limitText", { premium }) }
        : { limitTitle: t("captionFull", { limit }), limitText: undefined }
}

/** Builds the fixed label bundle for {@link DevicesPairBase}. */
export const devicesLabelsOf = (t: DevicesTranslate, allowance: RelayDeviceAllowance | undefined): DevicesLabels => ({
    pageTitle: t("pageHeading"),
    crumbLabel: t("crumb.label"),
    crumbProfile: t("crumb.profile"),
    crumbHref: APP_ROUTES.profile,
    connect: t("connect"),
    connectNewTitle: t("connectNewTitle"),
    pairedTitle: t("pairedTitle"),
    emptyTitle: t("emptyTitle"),
    emptyText: t("emptyText"),
    online: t("online"),
    offline: t("offline"),
    revoke: t("revoke"),
    revoking: t("revoking"),
    rowMenu: (name) => t("rowMenu", { name }),
    revokeTitle: (name) => t("revokeTitle", { name }),
    revokeText: t("revokeText"),
    revokeConfirm: t("revokeConfirm"),
    revokeKeep: t("revokeKeep"),
    rulesTitle: t("rulesTitle"),
    tasksTitle: t("tasks.title"),
    installErrorsTitle: t("install.errorsTitle"),
    guideLabel: t("guideLabel"),
    connectMoreTitle: t("connectMoreTitle"),
    allowed: t("allowed"),
    denied: t("denied"),
    closeLabel: t("closeLabel"),
    dialogTitle: t("connectTitle"),
    codeLabel: t("codeLabel"),
    codePlaceholder: t("codePlaceholder"),
    previewName: t("previewName"),
    previewSystem: t("previewSystem"),
    previewExpires: t("previewExpires"),
    previewHint: t("previewHint"),
    confirm: t("confirm"),
    confirming: t("confirming"),
    cancel: t("cancel"),
    ...limitLabelsOf(t, allowance),
    plansLabel: t("plansLabel"),
    connectAiTitle: t("connectAiTitle"),
    connectAiText: t("connectAiText"),
    connectAiAction: t("connectAiAction"),
    copy: t("copy"),
    copied: t("copied"),
    copyFailed: t("copyFailed"),
})
