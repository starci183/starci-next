"use client"

import { useFormatter, useTranslations } from "next-intl"
import { useState } from "react"
import { useSession } from "@/hooks/auth"
import {
    devicesLabelsOf,
    devicesNoticeOf,
    installOf,
    metaOf,
    pairedDevicesOf,
    platformWords,
    rulesOf,
    summariesOf,
    tokenNoticeOf,
    tokenRowsOf,
    useDevicePairing,
} from "@/hooks/devices"
import { useMcpConnect } from "@/hooks/mcpConnect"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryMyPremiumSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { APP_ROUTES } from "@/modules/routes"
import type { DevicesTab } from "@/modules/types"
import { PAIRED_DEVICES_PLACEHOLDER, TOKENS_PLACEHOLDER } from "./placeholders"
import { DevicesPairBase } from "./component"

const FREE_LIMIT = 1
const PREMIUM_LIMIT = 2

const dialogOf = (
    t: ReturnType<typeof useTranslations>,
    format: ReturnType<typeof useFormatter>,
    pairing: ReturnType<typeof useDevicePairing>,
    isConnectOpen: boolean,
) => ({
    isOpen: isConnectOpen && pairing.confirmedName === undefined,
    code: pairing.code,
    preview:
        pairing.preview === undefined
            ? undefined
            : {
                  name: pairing.preview.name,
                  system: platformWords(t, pairing.preview.platform),
                  expires: format.relativeTime(new Date(pairing.preview.expiresAt), new Date()),
              },
    isCodeUnknown: pairing.isCodeUnknown,
    canConfirm: pairing.preview !== undefined && !pairing.isConfirming,
    isConfirming: pairing.isConfirming,
    notice: pairing.isCodeUnknown ? "" : devicesNoticeOf(t, pairing),
    isLimit: pairing.issue === "deviceLimit",
})

const mcpOf = (
    t: ReturnType<typeof useTranslations>,
    connect: ReturnType<typeof useMcpConnect>,
    tokensSlot: ReturnType<typeof settledListSlot<ReturnType<typeof tokenRowsOf>[number]>>,
    tokenCount: number,
    tokenLimit: number,
    isCreateOpen: boolean,
) => ({
    commands: [
        { id: "claude", label: t("mcpClaudeLabel"), command: t("mcpClaudeCommand", { endpoint: connect.endpoint }) },
        { id: "codex", label: t("mcpCodexLabel"), command: t("mcpCodexCommand", { endpoint: connect.endpoint }) },
    ],
    tokens: tokensSlot,
    placeholder: TOKENS_PLACEHOLDER,
    caption: tokenCount === 0 ? t("mcpTokensEmptyText") : t("mcpTokensCaption", { count: tokenCount, limit: tokenLimit }),
    isCreateOpen,
    name: connect.name,
    isCreating: connect.isCreating,
    createdSecret: connect.created?.secret,
    notice: tokenNoticeOf(t, connect.issue),
})

/** The machines screen of the learner: pair a machine with a code from the CLI, manage paired machines, and hold MCP tokens. */
export const DevicesPair = () => {
    const t = useTranslations("app.devices")
    const format = useFormatter()
    const isSignedIn = useSession().status === "signed-in"
    const pairing = useDevicePairing(isSignedIn)
    const connect = useMcpConnect(isSignedIn)
    const premium = useQueryMyPremiumSwr(isSignedIn).data
    const isPremium = premium?.isPremium === true
    const [tab, setTab] = useState<DevicesTab>("devices")
    const [isConnectOpen, setIsConnectOpen] = useState(false)
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    useDocumentTitle(t("pageTitle"))
    const limit = isPremium ? PREMIUM_LIMIT : FREE_LIMIT
    const plan = isPremium ? t("planPremium") : t("planFree")
    const tokenLimit = connect.connection?.mcpConnectInfo.tokenLimit ?? 5
    const tokens = connect.connection?.mcpTokens
    const devicesSlot = settledListSlot(
        mapSlot(slotOfSwr({ data: pairing.devices, error: pairing.devicesError, isLoading: pairing.isDevicesLoading }), () =>
            pairedDevicesOf(t, format, pairing),
        ),
    )
    const tokensSlot = settledListSlot(
        mapSlot(
            slotOfSwr({ data: connect.connection, error: connect.connectionError, isLoading: connect.isConnectionLoading }),
            () => tokenRowsOf(t, format, tokens ?? [], connect.revokingId),
        ),
    )
    return (
        <DevicesPairBase
            props={{
                labels: devicesLabelsOf(t),
                slotLabels: { ...useSlotLabels()(t("devicesEmpty")), error: t("devicesError") },
                errorText: t("devicesErrorHint"),
                tab,
                mcpCount: tokens?.length,
                meta: (count) => metaOf(t, tab, count, limit, plan, tokens?.length ?? 0, tokenLimit),
                caption: (count) => {
                    if (!isPremium) return t("captionFree")
                    return count >= PREMIUM_LIMIT ? t("captionFull") : t("captionLeft", { left: PREMIUM_LIMIT - count })
                },
                // On the free plan the button stays: the dialog behind it is the way to Premium.
                isFull: (count) => isPremium && count >= limit,
                steps: [
                    { title: t("step.run"), command: "npm i -g @starci/next-relay", note: t("step.runNote") },
                    { title: t("step.login"), command: "starci-relay login", note: t("step.loginNote") },
                    { title: t("step.confirm"), command: undefined, note: t("step.confirmNote") },
                ],
                install: installOf(t),
                rules: rulesOf(t),
                summaries: summariesOf(t, installOf(t), rulesOf(t)),
                devices: devicesSlot,
                placeholder: PAIRED_DEVICES_PLACEHOLDER,
                dialog: dialogOf(t, format, pairing, isConnectOpen),
                plansHref: APP_ROUTES.premium,
                mcp: mcpOf(t, connect, tokensSlot, tokens?.length ?? 0, tokenLimit, isCreateOpen),
            }}
            on={{
                selectTab: setTab,
                openConnect: (isOpen) => {
                    if (isOpen) pairing.setCode("")
                    setIsConnectOpen(isOpen)
                },
                changeCode: pairing.setCode,
                confirm: pairing.confirm,
                revoke: pairing.revoke,
                retry: pairing.retryDevices,
                openCreate: setIsCreateOpen,
                changeName: connect.setName,
                createToken: () => {
                    connect.create()
                    setIsCreateOpen(false)
                },
                revokeToken: connect.revoke,
                dismissCreated: connect.dismissCreated,
                retryTokens: connect.retry,
            }}
        />
    )
}
