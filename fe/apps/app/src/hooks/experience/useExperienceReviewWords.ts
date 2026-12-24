"use client"

import { useTranslations } from "next-intl"
import { useMoment } from "@/hooks/day"
import { isSidebarPart } from "./experience.shared"
import { useExperienceWords, type ExperienceWords } from "./useExperienceWords"

/** The words of the review queue and the review item: the experience words plus a date with its hour. */
export interface ExperienceReviewWords extends ExperienceWords {
    /** A date with its hour, e.g. 12 thg 11, 2026, 09:20. */
    readonly moment: (iso: string) => string
}

/** The review screens' words, built on the shared experience words, with the parts named as the sidebar names them. */
export const useExperienceReviewWords = (): ExperienceReviewWords => {
    const words = useExperienceWords()
    const nav = useTranslations("app.shell.nav")
    const moment = useMoment()
    return {
        ...words,
        part: (part) => (isSidebarPart(part) ? nav(part) : words.part(part)),
        moment,
    }
}
