"use client"

import { useLocale, useTranslations } from "next-intl"
import { navigation } from "@starci-next/i18n/navigation"
import { APP_ROUTES } from "@/modules/routes"
import type { PublicCvLabels } from "@/modules/types"

const STEP_IDS = ["proved", "graded", "signed"] as const

/** Resolves the fixed words of the public CV page. */
export const usePublicCvLabels = (): PublicCvLabels => {
    const t = useTranslations("app.publicCv")
    const locale = useLocale()
    const shell = useTranslations("app.shell")
    return {
        brand: shell("brand"),
        logoSrc: "/brand/logo.png",
        homeHref: navigation.getPathname({ href: APP_ROUTES.home, locale }),
        signIn: t("signIn"),
        signInHref: navigation.getPathname({ href: APP_ROUTES.signIn, locale }),
        verifiedBy: t("verifiedBy"),
        unverified: t("publicProfile"),
        share: t("share"),
        linesTitle: t("linesTitle"),
        note: t("note"),
        empty: t("empty"),
        allSources: t("allSources"),
        sourcesLabel: t("sourcesLabel"),
        figuresLabel: t("figuresLabel"),
        verify: t("verify"),
        whyTitle: t("whyTitle"),
        steps: STEP_IDS.map((id) => ({ id, label: t(`steps.${id}.label`), description: t(`steps.${id}.description`) })),
        whyNote: t("whyNote"),
        footNote: t("footNote"),
        footCta: t("footCta"),
        notFoundTitle: t("notFoundTitle"),
        notFoundDescription: t("notFoundDescription"),
        notFoundHome: t("notFoundHome"),
        copy: t("copy"),
        copied: t("copied"),
        copyError: t("copyError"),
    }
}
