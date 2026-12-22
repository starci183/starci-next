"use client"

import { useTranslations } from "next-intl"
import type { PathsLabelSet } from "./paths.shared"

/** Resolves the fixed words of the goal screen from the `app.paths` catalog. */
export const usePathsLabels = (): PathsLabelSet => {
    const t = useTranslations("app.paths")
    return {
        intro: { title: t("title"), description: t("description") },
        empty: t("empty"),
        emptyAction: t("emptyAction"),
        errorTitle: t("errorTitle"),
        errorText: t("errorText"),
        card: {
            current: t("card.current"),
            doneLabel: t("card.doneLabel"),
            view: t("card.view"),
        },
        dialog: {
            doneTitle: t("dialog.doneTitle"),
            checksTitle: t("dialog.checksTitle"),
            checksNote: t("dialog.checksNote"),
            stagesTitle: t("dialog.stagesTitle"),
            timeline: t("dialog.timeline"),
            close: t("dialog.close"),
            choose: t("card.choose"),
            switchTo: t("card.switchTo"),
            current: t("card.current"),
        },
        switchConfirm: {
            title: t("switchConfirm.title"),
            body: t("switchConfirm.body"),
            confirm: t("switchConfirm.confirm"),
            cancel: t("switchConfirm.cancel"),
        },
        signedOut: { title: t("signedOut.title"), body: t("signedOut.body"), action: t("signedOut.action") },
    }
}
