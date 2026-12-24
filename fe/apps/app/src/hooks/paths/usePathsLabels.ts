"use client"

import { useTranslations } from "next-intl"
import type { PathsLabelSet } from "./paths.shared"

/** Resolves the words of the goal screen from the `app.paths` catalog; the switch question names `switchTo` when one is asked. */
export const usePathsLabels = (switchTo?: string): PathsLabelSet => {
    const t = useTranslations("app.paths")
    return {
        pageTitle: t("pageTitle"),
        crumbLearn: t("crumbLearn"),
        trailLabel: t("trailLabel"),
        intro: { title: t("title"), description: t("description") },
        empty: t("empty"),
        emptyText: t("emptyText"),
        emptyAction: t("emptyAction"),
        errorTitle: t("errorTitle"),
        errorText: t("errorText"),
        card: {
            current: t("card.current"),
            doneLabel: t("card.doneLabel"),
            view: t("card.view"),
        },
        dialog: {
            checksTitle: t("dialog.checksTitle"),
            checksNote: t("dialog.checksNote"),
            stagesTitle: t("dialog.stagesTitle"),
            close: t("dialog.close"),
            choose: t("card.choose"),
            switchTo: t("card.switchTo"),
            current: t("card.current"),
        },
        switchConfirm: {
            title:
                switchTo === undefined ? t("switchConfirm.title") : t("switchConfirm.titleNamed", { path: switchTo }),
            body: t("switchConfirm.body"),
            confirm: t("switchConfirm.confirm"),
            cancel: t("switchConfirm.cancel"),
        },
        guestChoose: t("signedOut.choose"),
    }
}
