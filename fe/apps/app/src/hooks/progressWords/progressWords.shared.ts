import type { InlineStatusState } from "@starci/grammar/common"
import type { useFormatter, useTranslations } from "next-intl"

/** The translator of the `app.progress` catalog. */
export type ProgressTranslate = ReturnType<typeof useTranslations>

/** The formatter of the reader's locale. */
export type ProgressFormatter = ReturnType<typeof useFormatter>

/** A status chip. */
export type ProgressBadge = { readonly label: string; readonly state: InlineStatusState }

/** The chip of a proof state: proved is done, practising runs, nothing yet has none. */
export const proofBadgeOf = (t: ProgressTranslate, state: string): ProgressBadge | undefined => {
    if (state === "proved") return { label: t("harness.proved"), state: "done" }
    if (state === "practising") return { label: t("harness.practising"), state: "inProgress" }
    return undefined
}
