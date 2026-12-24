"use client"

import { useTranslations } from "next-intl"
import { publicCvTitleOf } from "@/modules/public-cv-head"
import type { PublicCvShareLabels } from "@/modules/types"
import { shareTargetsOf } from "./publicCv.shared"

/** The host a pasted link names under its preview; empty until the address of the page is known. */
const hostOf = (url: string): string => (URL.canParse(url) ? new URL(url).host : "")

/** The words and targets of the share sheet of one learner's CV. */
export const useShareLabels = (name: string, url: string): PublicCvShareLabels => {
    const t = useTranslations("app.publicCv")
    return {
        title: t("shareTitle", { name }),
        closeLabel: t("shareClose"),
        linkLabel: t("shareLink"),
        previewHost: hostOf(url),
        previewTitle: publicCvTitleOf(t, name),
        previewAlt: t("sharePreviewAlt", { name }),
        previewFailed: t("sharePreviewFailed"),
        other: t("shareOther"),
        targets: shareTargetsOf(url),
    }
}
