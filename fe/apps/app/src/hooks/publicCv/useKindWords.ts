"use client"

import { useTranslations } from "next-intl"
import { PUBLIC_CV_EVIDENCE, type PublicCvLine } from "./publicCv.shared"

/** The kinds of proof a line rests on, in words. */
export const useKindWords = () => {
    const t = useTranslations("app.publicCv")
    return (line: PublicCvLine): string =>
        line.evidence
            .map((entry) =>
                t(`evidence.${PUBLIC_CV_EVIDENCE.has(entry.kind) ? entry.kind : "other"}`, { count: entry.count ?? 0 }),
            )
            .join(", ")
}
