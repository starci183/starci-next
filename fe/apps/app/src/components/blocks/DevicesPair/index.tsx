"use client"

import { useFormatter, useTranslations } from "next-intl"
import { useState } from "react"
import { useSession } from "@/hooks/auth"
import {
    canUpgrade,
    captionOf,
    devicesLabelsOf,
    devicesNoticeOf,
    installOf,
    metaOf,
    pairedDevicesOf,
    platformWords,
    rulesOf,
    summariesOf,
    useDevicePairing,
} from "@/hooks/devices"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryRelayDeviceAllowanceSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { APP_ROUTES } from "@/modules/routes"
import type { DeviceRow } from "@/modules/types"
import { DevicesPairBase } from "./component"

/** The fake device list with the geometry of a settled one. */
const PAIRED_DEVICES_PLACEHOLDER: ReadonlyArray<DeviceRow> = [1, 2].map((index) => ({
    id: `placeholder-${index}`,
    name: " ".repeat(14),
    detail: " ".repeat(30),
    isOnline: false,
    isRevoking: false,
}))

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

/** The machines screen of the learner: pair a machine with a code from the CLI and manage the paired ones; the AI access tokens live on /connect. */
export const DevicesPair = () => {
    const t = useTranslations("app.devices")
    const format = useFormatter()
    const isSignedIn = useSession().status === "signed-in"
    const pairing = useDevicePairing(isSignedIn)
    // The limits come from the server that enforces them; until they are read the page says no number.
    const allowance = useQueryRelayDeviceAllowanceSwr(isSignedIn).data
    const [isConnectOpen, setIsConnectOpen] = useState(false)
    useDocumentTitle(t("pageTitle"))
    const devicesSlot = settledListSlot(
        mapSlot(slotOfSwr({ data: pairing.devices, error: pairing.devicesError, isLoading: pairing.isDevicesLoading }), () =>
            pairedDevicesOf(t, format, pairing),
        ),
    )
    return (
        <DevicesPairBase
            props={{
                labels: devicesLabelsOf(t, allowance),
                slotLabels: { ...useSlotLabels()(t("devicesEmpty")), error: t("devicesError") },
                errorText: t("devicesErrorHint"),
                meta: (count) => metaOf(t, count, allowance),
                caption: (count) => captionOf(t, count, allowance),
                // On the free plan the button stays: the dialog behind it is the way to Premium.
                isFull: (count) => allowance !== undefined && !canUpgrade(allowance) && count >= allowance.deviceLimit,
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
                revokingName: pairing.askedDevice?.name,
                revokeIssue:
                    pairing.keptName === undefined ? undefined : t("error.revokeFailed", { name: pairing.keptName }),
                plansHref: allowance !== undefined && canUpgrade(allowance) ? APP_ROUTES.premium : undefined,
                connectAiHref: APP_ROUTES.connect,
            }}
            on={{
                openConnect: (isOpen) => {
                    if (isOpen) pairing.setCode("")
                    setIsConnectOpen(isOpen)
                },
                changeCode: pairing.setCode,
                confirm: pairing.confirm,
                askRevoke: pairing.askRevoke,
                cancelRevoke: pairing.cancelRevoke,
                confirmRevoke: pairing.confirmRevoke,
                retry: pairing.retryDevices,
            }}
        />
    )
}
