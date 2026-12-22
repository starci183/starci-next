"use client"

import type { InlineStatusState } from "@starci/grammar/common"
import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryPracticeNextSwr, useQueryPracticePatternsSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { practicePatternPath, practiceProblemPath } from "@/modules/routes"
import type { DataSlot, PracticePatternRow, SlotLabels } from "@/modules/types"
import {
    practiceCatalogHeaderOf,
    practiceCatalogLabelsOf,
    type PracticeCatalogHeader,
    type PracticeCatalogLabels,
} from "./practice.shared"

export type { PracticeCatalogHeader, PracticeCatalogLabels } from "./practice.shared"

/** Where a pattern stands for the learner: nothing yet, some problems accepted, or all of them. */
export type PracticePatternState = "new" | "doing" | "done"

/** The filter chips of the list: every pattern, or the patterns in one state. */
export type PracticeCatalogFilter = "all" | "doing" | "new" | "done"

/** The state chip of a started pattern: its word and how it is drawn. */
export type PracticePatternProgress = { readonly label: string; readonly state: InlineStatusState }

/** One pattern as the list draws it. */
export type PracticePatternItemView = {
    readonly id: string
    readonly title: string
    readonly position: number
    readonly description: string
    /** How far the pattern is, once the learner has started it; a pattern not started says nothing. */
    readonly progress: PracticePatternProgress | undefined
    /** The share of the pattern's problems accepted, 0 to 100. */
    readonly percent: number
    readonly href: string
}

/** The problem the learner left unfinished, in words. */
export type PracticeResumeView = { readonly title: string; readonly description: string; readonly href: string }

type PracticeCatalogScreenPropsFilterOptionsItem = { readonly value: string; readonly label: string; readonly count: number }

type PracticeCatalogScreenOn = {
    readonly retry: () => void
    readonly setQuery: (value: string) => void
    readonly setFilter: (value: string) => void
    readonly clearFilters: () => void
}

type PracticeCatalogScreenProps = {
        readonly header: PracticeCatalogHeader
        readonly slot: DataSlot<ReadonlyArray<PracticePatternItemView>>
        readonly placeholder: ReadonlyArray<PracticePatternItemView>
        readonly slotLabels: SlotLabels
        readonly errorDescription: string
        readonly labels: PracticeCatalogLabels
        readonly resume: PracticeResumeView | null
        readonly isFirstVisit: boolean
        readonly query: string
        readonly filter: PracticeCatalogFilter
        readonly filterOptions: ReadonlyArray<PracticeCatalogScreenPropsFilterOptionsItem>
    }

/** The Practice catalog screen: every number and word resolved, the filter state and its commands. */
export type PracticeCatalogScreen = {
    readonly props: PracticeCatalogScreenProps
    readonly on: PracticeCatalogScreenOn
}

/** The same-shape list the skeleton draws while the first read runs. */
const PRACTICE_CATALOG_PLACEHOLDER: ReadonlyArray<PracticePatternItemView> = [1, 2, 3, 4, 5].map((n) => ({
    id: `placeholder-${n}`,
    title: "xxxxxxxxxxxx",
    position: n,
    description: "xxxxxxxxxxxxxxxx",
    progress: undefined,
    percent: 0,
    href: `/${n}`,
}))

/** The filters, in the order the chips list them. */
const FILTERS: ReadonlyArray<PracticeCatalogFilter> = ["all", "doing", "new", "done"]

/** The filter a chip value names; anything else keeps every pattern. */
const filterOf = (value: string): PracticeCatalogFilter => FILTERS.find((each) => each === value) ?? "all"

/** Where a pattern stands: done when all its problems are accepted, doing once one is, else new. */
const stateOf = (pattern: PracticePatternRow): PracticePatternState => {
    if (pattern.problemCount > 0 && pattern.acceptedCount >= pattern.problemCount) return "done"
    return pattern.acceptedCount > 0 ? "doing" : "new"
}

/** The text the search matches a pattern against: its title without accents or case. */
const foldOf = (text: string): string =>
    text
        .normalize("NFD")
        .replaceAll(/\p{Diacritic}/gu, "")
        .replaceAll(String.fromCodePoint(0x111), "d")
        .toLowerCase()

type ResumeRead = NonNullable<ReturnType<typeof useQueryPracticeNextSwr>["data"]>["resume"]

const resumeViewOf = (
    resumeRead: ResumeRead | null,
    t: ReturnType<typeof useTranslations<"app.practice.catalog">>,
): PracticeResumeView | null => {
    if (resumeRead === null) return null
    const description =
        resumeRead.failedTestIndex === null
            ? t("resumeLine", { pattern: resumeRead.patternTitle, attempts: resumeRead.attempts })
            : t("resumeLineTest", { pattern: resumeRead.patternTitle, attempts: resumeRead.attempts, test: resumeRead.failedTestIndex + 1 })
    return { title: resumeRead.title, description, href: practiceProblemPath(resumeRead.slug) }
}

/** The connected Practice catalog: reads the patterns and the next problem, words each pattern and filters in the browser. */
export const usePracticeCatalogScreen = (): PracticeCatalogScreen => {
    const locale = useLocale()
    const t = useTranslations("app.practice.catalog")
    const slotLabels = useSlotLabels()(t("emptyTitle"))
    const read = useQueryPracticePatternsSwr(locale)
    const next = useQueryPracticeNextSwr(locale)
    const [query, setQuery] = useState("")
    const [filter, setFilter] = useState<PracticeCatalogFilter>("all")
    useDocumentTitle(t("pageTitle"))
    const catalog = slotOfSwr(read)
    const patterns = "items" in catalog ? catalog.items : []
    const stateById = new Map(patterns.map((pattern) => [pattern.patternId, stateOf(pattern)]))
    const searched = foldOf(query.trim())
    const matchesSearch = (title: string): boolean => searched === "" || foldOf(title).includes(searched)
    const countOf = (each: PracticeCatalogFilter): number =>
        patterns.filter(
            (pattern) => (each === "all" || stateById.get(pattern.patternId) === each) && matchesSearch(pattern.title),
        ).length
    const progressOf = (state: PracticePatternState | undefined): PracticePatternProgress | undefined => {
        if (state === "done") return { label: t("filters.done"), state: "done" }
        return state === "doing" ? { label: t("filters.doing"), state: "inProgress" } : undefined
    }
    const items = patterns.map((pattern, index): PracticePatternItemView => ({
        id: pattern.patternId,
        title: pattern.title,
        position: index + 1,
        description: t("row", { accepted: pattern.acceptedCount, total: pattern.problemCount }),
        progress: progressOf(stateById.get(pattern.patternId)),
        percent: pattern.problemCount === 0 ? 0 : Math.round((pattern.acceptedCount / pattern.problemCount) * 100),
        href: practicePatternPath(pattern.patternId),
    }))
    const wanted = foldOf(query.trim())
    const shown = items.filter(
        (item) =>
            (filter === "all" || stateById.get(item.id) === filter) &&
            (wanted === "" || foldOf(item.title).includes(wanted)),
    )
    const total = patterns.reduce((sum, pattern) => sum + pattern.problemCount, 0)
    const accepted = patterns.reduce((sum, pattern) => sum + pattern.acceptedCount, 0)
    const target = next.data?.next ?? null
    const resumeRead = next.data?.resume ?? null
    const isFailed = read.error !== undefined && read.data === undefined
    const header = practiceCatalogHeaderOf({
        t,
        retryLabel: slotLabels.retry,
        isFailed,
        hasData: read.data !== undefined,
        patternCount: patterns.length,
        total,
        accepted,
        target,
    })
    return {
        props: {
            // When the next problem is the unfinished one, its row is the one command: the header does not say it twice.
            header: target !== null && target.slug === resumeRead?.slug ? { ...header, action: null } : header,
            // No pattern at all is the page's own empty notice; a filter with no match stays the list's.
            slot: "isEmpty" in catalog ? { isEmpty: true } : settledListSlot(mapSlot(catalog, () => shown)),
            placeholder: PRACTICE_CATALOG_PLACEHOLDER,
            slotLabels: { ...slotLabels, error: t("errorTitle") },
            errorDescription: t("errorText"),
            labels: practiceCatalogLabelsOf(t, accepted, total),
            resume: resumeViewOf(resumeRead, t),
            isFirstVisit: read.data !== undefined && accepted === 0 && resumeRead === null,
            query,
            filter,
            filterOptions: FILTERS.map((each) => ({ value: each, label: t(`filters.${each}`), count: countOf(each) })),
        },
        on: {
            retry: () => void read.mutate(),
            setQuery,
            setFilter: (value) => setFilter(filterOf(value)),
            clearFilters: () => {
                setQuery("")
                setFilter("all")
            },
        },
    }
}
