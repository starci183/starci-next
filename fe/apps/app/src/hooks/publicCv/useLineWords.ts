"use client"

import { useTranslations } from "next-intl"
import { plainLineOf, useExperienceWords } from "@/hooks/experience"
import { verifyPath } from "@/modules/routes"
import type { PublicCvLineView } from "@/modules/types"
import type { PublicCvLine } from "./publicCv.shared"
import { useKindWords } from "./useKindWords"
import { useSignDate } from "./useSignDate"

/** How a line is worded on the page. */
export const useLineWords = () => {
    const t = useTranslations("app.publicCv")
    const words = useExperienceWords()
    const signDate = useSignDate()
    const kindsOf = useKindWords()
    return (line: PublicCvLine): PublicCvLineView => {
        return {
            id: line.verificationCode,
            title: plainLineOf(line.line),
            sourceId: line.source,
            sourceLabel: words.part(line.source),
            subject: line.subject,
            proofText: t("proof", { kinds: kindsOf(line) }),
            signText: t(line.signerRole === "REVIEWER" ? "signedReviewer" : "signedTeacher", {
                date: signDate(line.signedAt),
            }),
            code: line.verificationCode,
            verifyHref: verifyPath(line.verificationCode),
        }
    }
}
