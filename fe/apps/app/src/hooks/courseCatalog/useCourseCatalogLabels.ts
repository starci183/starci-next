"use client"

import { useTranslations } from "next-intl"
import type { CourseCatalogLabels } from "@starci-next/ui"

/** Resolves all translated labels for the course catalog screen and concept map. */
export const useCourseCatalogLabels = (): CourseCatalogLabels => {
    const t = useTranslations("app.courseCatalog")
    return {
        catalogLabel: t("catalogLabel"),
        free: t("clusterFree"),
        premium: t("clusterPremium"),
        progress: {
            notStarted: t("progressNotStarted"),
            inProgress: t("progressInProgress"),
            done: t("progressDone"),
        },
        progressCases: (passed, total) => t("progressCases", { passed, total }),
        search: {
            label: t("searchLabel"),
            placeholder: t("searchPlaceholder"),
            clear: t("searchClear"),
            noMatch: t("noMatch"),
        },
        lessonsEmpty: t("lessonsEmpty"),
        soon: t("soon"),
        listLabel: t("listLabel"),
        requires: (names) => t("lessonRequires", { names }),
        moreOnMap: (count) => t("moreOnMap", { count }),
        seeMap: t("seeMap"),
        map: {
            label: t("mapLabel"),
            words: {
                cluster: t("mapCluster"),
                step: (step) => t("mapStep", { step: step + 1 }),
                count: (ready, total) => t("mapCount", { ready, total }),
                requires: t("mapLegendRequires"),
                unlocks: t("mapUnlocks"),
                none: t("mapNone"),
                open: t("mapOpen"),
                soon: t("soon"),
                hint: t("mapHint"),
                readyOnly: t("mapReadyOnly"),
                all: t("mapAll"),
            },
            kindLabels: { concept: t("mapKindConcept"), pattern: t("mapKindPattern") },
            emptyLabel: t("mapEmpty"),
        },
    }
}
