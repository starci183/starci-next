import type { useFormatter, useTranslations } from "next-intl"
import type { DevicePairing } from "./useDevicePairing"
import type { McpConnectIssue } from "@/hooks/mcpConnect"
import type { DeviceRow, DevicesInstallGuide, DevicesLabels, DevicesRule, DevicesTab, TokenRow } from "@/modules/types"
import { ApiFailure } from "@/modules/failure"

/** Why a pairing step did not go through, as the screen words it; each comes from a stable error code, never a status. */
export type PairingIssue = "none" | "codeNotFound" | "deviceLimit" | "other"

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

/** Raw MCP token fields returned by the connection query. */
export interface RawMcpToken {
    readonly id: string
    readonly name: string
    readonly hint: string
    readonly createdAt: string
    readonly lastUsedAt: string | null
}

const NOW = (): Date => new Date()
const INSTALL_STEPS = ["prereq", "install", "login", "service", "update", "remove"] as const
const INSTALL_ERRORS = ["notFound", "node", "permission", "code", "service"] as const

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

/** Maps an MCP token issue to user-facing copy. */
export const tokenNoticeOf = (t: DevicesTranslate, issue: McpConnectIssue): string =>
    issue === "none" ? "" : t(`mcpError.${issue}`)

/** Converts paired devices into display rows. */
export const pairedDevicesOf = (
    t: DevicesTranslate,
    format: DevicesFormatter,
    pairing: DevicePairing,
): ReadonlyArray<DeviceRow> =>
    (pairing.devices ?? []).map((device) => {
        const platform = platformWords(t, device.platform)
        const paired = format.dateTime(new Date(device.pairedAt), { dateStyle: "short" })
        return {
            id: device.id,
            name: device.name,
            detail:
                device.lastSeenAt === null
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

/** Converts MCP tokens into display rows. */
export const tokenRowsOf = (
    t: DevicesTranslate,
    format: DevicesFormatter,
    tokens: ReadonlyArray<RawMcpToken>,
    revokingId: string | undefined,
): ReadonlyArray<TokenRow> =>
    tokens.map((token) => {
        const hint = token.hint
        const created = format.dateTime(new Date(token.createdAt), { dateStyle: "short" })
        return {
            id: token.id,
            name: token.name,
            detail:
                token.lastUsedAt === null
                    ? t("tokenNeverUsed", { hint, created })
                    : t("tokenUsed", {
                          hint,
                          created,
                          when: format.relativeTime(new Date(token.lastUsedAt), NOW()),
                      }),
            isRevoking: revokingId === token.id,
        }
    })

/** Builds the header meta string for the active tab. */
export const metaOf = (
    t: DevicesTranslate,
    tab: DevicesTab,
    count: number | undefined,
    limit: number,
    plan: string,
    mcpCount: number,
    tokenLimit: number,
): string => {
    if (tab !== "devices") return t("metaMcp", { count: mcpCount, limit: tokenLimit, text: t("mcpSub") })
    return count === undefined ? t("pageSub") : t("metaDevices", { count, limit, plan, text: t("pageSub") })
}

/** Builds the fixed label bundle for {@link DevicesPairBase}. */
export const devicesLabelsOf = (t: DevicesTranslate): DevicesLabels => ({
    pageTitle: t("pageHeading"),
    devicesTab: t("devicesTab"),
    mcpTab: t("mcpTab"),
    tabsLabel: t("tabsLabel"),
    connect: t("connect"),
    connectNewTitle: t("connectNewTitle"),
    pairedTitle: t("pairedTitle"),
    emptyTitle: t("emptyTitle"),
    emptyText: t("emptyText"),
    online: t("online"),
    offline: t("offline"),
    revoke: t("revoke"),
    rulesTitle: t("rulesTitle"),
    installTitle: t("install.title"),
    installErrorsTitle: t("install.errorsTitle"),
    allowed: t("allowed"),
    denied: t("denied"),
    closeLabel: t("closeLabel"),
    dialogTitle: t("connectTitle"),
    codeLabel: t("codeLabel"),
    codePlaceholder: t("codePlaceholder"),
    codeUnknown: t("error.codeNotFound"),
    previewName: t("previewName"),
    previewSystem: t("previewSystem"),
    previewExpires: t("previewExpires"),
    previewHint: t("previewHint"),
    confirm: t("confirm"),
    confirming: t("confirming"),
    cancel: t("cancel"),
    limitTitle: t("limitTitle"),
    limitText: t("limitText"),
    plansLabel: t("plansLabel"),
    mcpAskTitle: t("mcpAskTitle"),
    mcpAskText: t("mcpAskText"),
    mcpTokensTitle: t("mcpTokensTitle"),
    mcpTokensEmpty: t("mcpTokensEmpty"),
    mcpCreate: t("mcpCreate"),
    mcpCreateTitle: t("mcpCreateTitle"),
    mcpCreateHint: t("mcpCreateHint"),
    mcpNameLabel: t("mcpNameLabel"),
    mcpNamePlaceholder: t("mcpNamePlaceholder"),
    mcpCreating: t("mcpCreating"),
    mcpCreatedTitle: t("mcpCreatedTitle"),
    mcpCreatedHint: t("mcpCreatedHint"),
    mcpDismiss: t("mcpDismiss"),
    copy: t("copy"),
    copied: t("copied"),
    copyFailed: t("copyFailed"),
})

/** Builds the relay installation guide steps and common errors. */
export const installOf = (t: DevicesTranslate): DevicesInstallGuide => ({
    steps: INSTALL_STEPS.map((key) => ({
        title: t(`install.steps.${key}.title`),
        command: t(`install.steps.${key}.command`),
        note: t(`install.steps.${key}.note`),
    })),
    errors: INSTALL_ERRORS.map((key) => ({
        id: key,
        title: t(`install.errors.${key}.title`),
        note: t(`install.errors.${key}.note`),
    })),
})

/** Builds the CLI permission rules list. */
export const rulesOf = (t: DevicesTranslate): ReadonlyArray<DevicesRule> =>
    (["run", "send", "relay", "prove", "files"] as const).map((key) => ({
        id: key,
        text: t(`rule.${key}.text`),
        note: t.has(`rule.${key}.note`) ? t(`rule.${key}.note`) : undefined,
        isAllowed: key === "run" || key === "send" || key === "relay",
    }))
