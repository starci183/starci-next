"use client"

import { useFormatter, useTranslations } from "next-intl"
import { isSidebarPart } from "./experience.shared"
import { useExperienceWords, type ExperienceWords } from "./useExperienceWords"

/** The words of the review queue and the review item: the experience words plus a day and month with the time of day. */
export interface ExperienceReviewWords extends ExperienceWords {
    /** A day and month with the time of day, e.g. 12/11, 09:20. */
    readonly moment: (iso: string) => string
}

/** The review screens' words, built on the shared experience words, with the parts named as the sidebar names them. */
export const useExperienceReviewWords = (): ExperienceReviewWords => {
    const words = useExperienceWords()
    const t = useTranslations("app.experience")
    const nav = useTranslations("app.shell.nav")
    const format = useFormatter()
    return {
        ...words,
        part: (part) => (isSidebarPart(part) ? nav(part) : words.part(part)),
        moment: (iso) =>
            t("moment", {
                date: format.dateTime(new Date(iso), { day: "numeric", month: "numeric" }),
                time: format.dateTime(new Date(iso), { hour: "2-digit", minute: "2-digit" }),
            }),
    }
}
