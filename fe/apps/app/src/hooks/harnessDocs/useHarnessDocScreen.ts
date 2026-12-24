"use client"

import type { PageHeaderContent } from "@starci/grammar/common"
import { useLocale, useTranslations } from "next-intl"
import { pageFailureOf } from "@/hooks/harnessPage"
import { harnessHeaderOf, outlineOf, useHarnessCommonLabels, type HarnessCommonLabels } from "@/hooks/harness"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessDocSwr, useQueryHarnessDocsSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { HARNESS_ROUTES, harnessDocPath } from "@/modules/routes"
import type { DataSlot, HarnessOutlineEntry, HarnessSectionView, SlotLabels, HarnessPageFailure } from "@/modules/types"

/** One article as drawn: its sections and its outline. */
export type HarnessDocPageView = {
    readonly title: string
    readonly summary: string
    readonly sections: ReadonlyArray<HarnessSectionView>
    readonly outline: ReadonlyArray<HarnessOutlineEntry>
}

/** One article of the list beside the one on screen. */
export type HarnessDocNavItem = {
    readonly id: string
    readonly title: string
    readonly href: string
    readonly isCurrent: boolean
}

/** The words of the article page. */
export type HarnessDocLabels = {
    readonly navTitle: string
    readonly navEmpty: string
    readonly outlineTitle: string
    readonly outlineEmpty: string
    readonly backLabel: string
}

type HarnessDocScreenOn = { readonly retry: () => void }

type HarnessDocScreenProps = {
        readonly header: PageHeaderContent
        readonly slot: DataSlot<HarnessDocPageView>
        readonly placeholder: HarnessDocPageView
        readonly slotLabels: SlotLabels
        readonly labels: HarnessDocLabels
        readonly docs: ReadonlyArray<HarnessDocNavItem>
        readonly common: HarnessCommonLabels
        /** Where the way back of an article that could not be read leads. */
        readonly backHref: string
        readonly pageNotice: HarnessPageFailure | undefined
    }

/** The article page. */
export type HarnessDocScreen = {
    readonly props: HarnessDocScreenProps
    readonly on: HarnessDocScreenOn
}

/** The same-shape article the skeleton draws while the first read runs. */
const HARNESS_DOC_PLACEHOLDER: HarnessDocPageView = {
    title: "",
    summary: "",
    sections: [
        { id: "s1", title: "", markdown: "" },
        { id: "s2", title: "", markdown: "" },
    ],
    outline: [
        { id: "o1", label: "", href: "#o1" },
        { id: "o2", label: "", href: "#o2" },
        { id: "o3", label: "", href: "#o3" },
    ],
}

/** What the route hands the article page: the article in the address. */
type DocRoute = { readonly slug: string }

/** The connected article page: reads the article and cuts its markdown into anchored sections with an outline. */
export const useHarnessDocScreen = (route: DocRoute): HarnessDocScreen => {
    const locale = useLocale()
    const t = useTranslations("app.harness.doc")
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const read = useQueryHarnessDocSwr(route.slug, locale)
    const list = useQueryHarnessDocsSwr(locale)
    useDocumentTitle(read.data?.title)
    const slot = mapSlot(slotOfSwr(read), (doc): HarnessDocPageView => ({
        title: doc?.title ?? "",
        summary: (doc?.summary ?? "").replaceAll("`", ""),
        sections: doc?.sections ?? [],
        outline: outlineOf(doc?.sections ?? []),
    }))
    const labelsForSlot = slotLabels(t("missing"), { title: t("errorTitle"), text: t("errorText") })
    const pageNotice = pageFailureOf(slot, labelsForSlot, () => void Promise.all([read.mutate(), list.mutate()]), { label: t("backToDocs"), href: HARNESS_ROUTES.docs })
    return {
        props: {
            header: harnessHeaderOf(common, {
                active: "docs",
                title: (read.data?.title ?? t("title")).replaceAll("`", ""),
                ...(read.data === undefined ? {} : { description: read.data.summary.replaceAll("`", "") }),
                trail: [[common.tabs.docs, HARNESS_ROUTES.docs]],
            }),
            slot,
            placeholder: HARNESS_DOC_PLACEHOLDER,
            slotLabels: labelsForSlot,
            pageNotice,
            labels: {
                navTitle: t("navTitle"),
                navEmpty: t("navEmpty"),
                outlineTitle: t("outlineTitle"),
                outlineEmpty: t("outlineEmpty"),
                backLabel: t("backToDocs"),
            },
            backHref: HARNESS_ROUTES.docs,
            docs:
                list.data === undefined
                    ? []
                    : list.data.map((doc) => ({
                          id: doc.slug,
                          title: doc.title.replaceAll("`", ""),
                          href: harnessDocPath(doc.slug),
                          isCurrent: doc.slug === route.slug,
                      })),
            common,
        },
        on: { retry: () => void Promise.all([read.mutate(), list.mutate()]) },
    }
}
