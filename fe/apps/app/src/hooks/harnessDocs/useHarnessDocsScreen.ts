"use client"

import type { PageHeaderContent } from "@starci/grammar/common"
import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { pageNoticesOf } from "@/hooks/harnessPage"
import { harnessHeaderOf, useHarnessCommonLabels } from "@/hooks/harness"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessDocsSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { HARNESS_ROUTES, harnessDocPath } from "@/modules/routes"
import type { DataSlot, SlotLabels, HarnessPageEmpty, HarnessPageFailure } from "@/modules/types"

/** One article of part 3 as the list draws it. */
export type HarnessDocItemView = {
    readonly slug: string
    readonly title: string
    readonly summary: string
    readonly href: string
}

/** The words of the list of articles. */
export type HarnessDocsLabels = {
    readonly listTitle: string
    readonly empty: string
    readonly noMatch: string
    readonly backLabel: string
    readonly filterLabel: string
    readonly filterPlaceholder: string
    readonly clearLabel: string
}

type HarnessDocsScreenOn = { readonly retry: () => void; readonly search: (query: string) => void }

type HarnessDocsScreenProps = {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<ReadonlyArray<HarnessDocItemView>>
    readonly placeholder: ReadonlyArray<HarnessDocItemView>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessDocsLabels
    readonly query: string
    readonly backHref: string
    readonly pageNotice: HarnessPageFailure | undefined
    readonly pageEmpty: HarnessPageEmpty | undefined
}

/** The list of articles of part 3. */
export type HarnessDocsScreen = {
    readonly props: HarnessDocsScreenProps
    readonly on: HarnessDocsScreenOn
}

/** The same-shape list the skeleton draws while the first read runs. */
const HARNESS_DOCS_PLACEHOLDER: ReadonlyArray<HarnessDocItemView> = [1, 2].map((n) => ({
    slug: `d${n}`,
    title: "",
    summary: "",
    href: `/${n}`,
}))

/** The connected list of articles: reads the catalog and words each article with its reading time. */
export const useHarnessDocsScreen = (): HarnessDocsScreen => {
    const locale = useLocale()
    const t = useTranslations("app.harness.docs")
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const read = useQueryHarnessDocsSwr(locale)
    const [query, setQuery] = useState("")
    const needle = query.trim().toLowerCase()
    useDocumentTitle(t("title"))
    const slot = settledListSlot(
        mapSlot(slotOfSwr(read), (docs) =>
            docs
                .filter((doc) => needle === "" || `${doc.title} ${doc.summary}`.toLowerCase().includes(needle))
                .map((doc): HarnessDocItemView => ({
                    slug: doc.slug,
                    title: doc.title.replaceAll("`", ""),
                    summary: doc.summary.replaceAll("`", ""),
                    href: harnessDocPath(doc.slug),
                })),
        ),
    )
    const labelsForSlot = slotLabels(t("empty"), { title: t("errorTitle"), text: t("errorText") })
    const back = { label: t("backToHub"), href: HARNESS_ROUTES.hub }
    const notices = pageNoticesOf(slot, labelsForSlot, t("emptyText"), () => void read.mutate(), back, needle !== "")
    return {
        props: {
            header: harnessHeaderOf(common, {
                active: "docs",
                title: t("title"),
                description: t("description"),
                trail: [],
            }),
            slot,
            placeholder: HARNESS_DOCS_PLACEHOLDER,
            slotLabels: labelsForSlot,
            ...notices,
            labels: {
                listTitle: t("listTitle"),
                empty: t("empty"),
                noMatch: t("noMatch"),
                backLabel: t("backToHub"),
                filterLabel: t("filterLabel"),
                filterPlaceholder: t("filterPlaceholder"),
                clearLabel: t("clearLabel"),
            },
            query,
            backHref: HARNESS_ROUTES.hub,
        },
        on: { retry: () => void read.mutate(), search: setQuery },
    }
}
