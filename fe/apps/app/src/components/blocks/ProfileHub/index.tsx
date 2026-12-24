"use client"

import { useTranslations } from "next-intl"
import { useProfileHub } from "@/hooks/profile"
import { useDocumentTitle } from "@/hooks/title"
import { ProfileHubBase } from "./component"

/** The connected profile: the learner's head, the ribbon of counts, the verified CV lines with the CV link, the goal path and the account rows, worded in the reader language. */
export const ProfileHub = () => {
    const hub = useProfileHub()
    const t = useTranslations("app.profile")
    useDocumentTitle(hub.pageTitle)
    return (
        <ProfileHubBase
            props={{
                labels: hub.labels,
                slotLabels: hub.slotLabels,
                views: hub.views,
                metaLine: hub.metaLine,
                isSaved: hub.isSaved,
                isCvLinkBusy: hub.isCvLinkBusy,
                copied: hub.copied,
            }}
            on={{
                ...hub.on,
                devicesCount: (count) => t("account.devices.count", { count }),
                devicesOnline: (count) => t("account.devices.someOnline", { count }),
            }}
        />
    )
}
