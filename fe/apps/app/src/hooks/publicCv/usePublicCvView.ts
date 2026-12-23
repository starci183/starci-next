"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { failureCodeOf, useExperienceWords } from "@/hooks/experience"
import { useLocalizedPathname } from "@/hooks/locale"
import { useOrigin } from "@/hooks/profile"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryPublicCvSwr } from "@/hooks/swr"
import { publicCvNameOf } from "@/modules/public-cv-head"
import type { DataSlot, PublicCvLabels, PublicCvScreenView, PublicCvShareLabels, SlotLabels } from "@/modules/types"
import {
    ALL_SOURCES,
    PUBLIC_CV_LIMIT,
    PUBLIC_CV_MISSING_CODES,
    PUBLIC_CV_SHORT_LIST,
    cvFiguresOf,
    linesOfSource,
    newestSignedAt,
    sourcesOf,
} from "./publicCv.shared"
import { useCanShare } from "./useCanShare"
import { useIsPhone } from "./useIsPhone"
import { usePreviewSrc } from "./usePreviewSrc"
import { useKindWords } from "./useKindWords"
import { useLineWords } from "./useLineWords"
import { useShareLabels } from "./useShareLabels"
import { useSignDate } from "./useSignDate"
import { usePublicCvLabels } from "./usePublicCvLabels"

const PUBLIC_CV_CHIPS_FROM = 8

type PublicCvViewInput = { readonly slug: string }

const PUBLIC_CV_SHAPES = ["notFound", "loading", "failed", "read"] as const
type PublicCvViewShape = (typeof PUBLIC_CV_SHAPES)[number]

/** Resolved view state and handlers for the public CV screen. */
export type PublicCvViewState = {
    readonly shape: PublicCvViewShape
    readonly slot: DataSlot<PublicCvScreenView>
    readonly slotLabels: SlotLabels
    readonly labels: PublicCvLabels
    readonly shareLabels: PublicCvShareLabels
    readonly source: string
    readonly isShareOpen: boolean
    readonly isPhone: boolean
    readonly canShare: boolean
    readonly url: string
    readonly previewSrc: string
    readonly name: string
    readonly retry: () => undefined
    readonly chooseSource: (next: string) => void
    readonly showMore: () => void
    readonly setShareOpen: (open: boolean) => void
    readonly shareNative: () => undefined
}

const shapeOf = (isNotFound: boolean, slot: DataSlot<PublicCvScreenView>): PublicCvViewShape => {
    if (isNotFound) return "notFound"
    if ("isLoading" in slot) return "loading"
    if ("isError" in slot) return "failed"
    return "read"
}

const usePageLabels = (): PublicCvLabels => {
    const t = useTranslations("app.publicCv")
    const labels = usePublicCvLabels()
    return {
        ...labels,
        note: t("linesNote"),
        steps: labels.steps.map((step) =>
            step.id === "signed" ? { ...step, description: t("signedStepText") } : step,
        ),
    }
}

/** Reads a public CV by slug, filters its lines by source, and manages its share sheet. */
export const usePublicCvView = (input: PublicCvViewInput): PublicCvViewState => {
    const t = useTranslations("app.publicCv")
    const locale = useLocale()
    const words = useExperienceWords()
    const signDate = useSignDate()
    const lineView = useLineWords()
    const kindsOf = useKindWords()
    const read = useQueryPublicCvSwr(decodeURIComponent(input.slug), locale)
    const isPhone = useIsPhone()
    const canShare = useCanShare()
    const previewSrc = usePreviewSrc()
    const [source, setSource] = useState(ALL_SOURCES)
    const [shown, setShown] = useState(0)
    const [isShareOpen, setIsShareOpen] = useState(false)
    const url = `${useOrigin()}${useLocalizedPathname()}`
    const labels = usePageLabels()
    const slotLabels = useSlotLabels()(labels.notFoundTitle, {
        title: t("cvLoadFailedTitle"),
        text: t("cvLoadFailedText"),
    })
    const limit = (isPhone ? PUBLIC_CV_LIMIT.phone : PUBLIC_CV_LIMIT.wide) + shown
    const isNotFound = read.error !== undefined && PUBLIC_CV_MISSING_CODES.has(failureCodeOf(read.error))
    const name = publicCvNameOf(read.data?.displayName ?? "", t("neutralName"))
    const shareLabels = useShareLabels(name, url)
    const slot = mapSlot(slotOfSwr(read), (cv): PublicCvScreenView => {
        const matching = linesOfSource(cv.lines, source)
        const newest = newestSignedAt(cv.lines)
        const hidden = Math.max(0, matching.length - limit)
        // A proof every line shares is said once under the title; a row names its proof only when the proofs differ.
        const proofs = [...new Set(cv.lines.map((line) => kindsOf(line)))]
        const sharedProof = proofs.length === 1 ? proofs[0] : undefined
        const lines = matching.slice(0, limit).map((line) => lineView(line))
        const everyNote = sharedProof === undefined ? t("aiAll") : t("proofAll", { kinds: sharedProof })
        return {
            name,
            avatarUrl: cv.avatarUrl ?? null,
            // The number of lines stands once, in the figures.
            facts: newest === undefined ? "" : t("factsUpdated", { date: signDate(newest) }),
            total: cv.lines.length,
            figures: cvFiguresOf(cv.lines, t, words.part),
            sources: cv.lines.length < PUBLIC_CV_CHIPS_FROM ? [] : sourcesOf(cv.lines, words.part),
            lines: sharedProof === undefined ? lines : lines.map((line) => ({ ...line, proofText: "" })),
            proofNote: proofs.length === 0 ? "" : everyNote,
            hidden,
            moreLabel: t("more", { count: hidden }),
            growNote: cv.lines.length > 0 && cv.lines.length <= PUBLIC_CV_SHORT_LIST ? t("fewNote", { name }) : "",
        }
    })
    return {
        shape: shapeOf(isNotFound, slot),
        slot,
        slotLabels,
        labels,
        shareLabels,
        source,
        isShareOpen,
        isPhone,
        canShare,
        url,
        previewSrc,
        name,
        retry: (): undefined => void read.mutate(),
        chooseSource: (next: string) => {
            setSource(next)
            setShown(0)
        },
        showMore: (): void => setShown((count) => count + PUBLIC_CV_LIMIT.wide),
        setShareOpen: setIsShareOpen,
        shareNative: (): undefined =>
            void navigator
                .share({ title: shareLabels.title, url })
                .catch((error: unknown) => error instanceof Error && error.name === "AbortError"),
    }
}
