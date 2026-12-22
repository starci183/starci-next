"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { useReviewDeckActions } from "@/hooks/review"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryReviewDecksSwr, useQueryReviewTodaySwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { useTrackTitle } from "./useTrackTitle"
import { reviewDecksLabelsOf } from "./reviewHub.shared"
import {
    REVIEW_DECKS_PLACEHOLDER,
    emptyKindOf,
    type ReviewDeckRow,
    type ReviewDecksEmpty,
    type ReviewDecksFilter,
} from "@/hooks/reviewDecks"
import { APP_ROUTES, reviewDeckPath } from "@/modules/routes"
import type { DataSlot, ReviewDeckSummaryView, SlotLabels } from "@/modules/types"

/** The one note after an add, with the way to undo it. */
export type ReviewDecksNote = { readonly text: string; readonly title: string; readonly isFailed: boolean }

/** The words of the decks screen. */
export type ReviewDecksLabels = Readonly<
    Record<
        | "breadcrumbs"
        | "root"
        | "listTitle"
        | "filterLabel"
        | "trackLabel"
        | "scrollPrevious"
        | "scrollNext"
        | "add"
        | "remove"
        | "undo"
        | "emptyAdded"
        | "emptyAddedText"
        | "emptyAddedAction"
        | "errorText"
        | "noMatch"
        | "clearFilters",
        string
    >
>

type ReviewDecksScreenPropsTrackOptionsItem = { readonly id: string; readonly label: string }

type ReviewDecksScreenPropsFilterOptionsItem = { readonly id: string; readonly label: string; readonly count: number }

type ReviewDecksScreenPropsHeader = { readonly title: string; readonly meta: string; readonly rootHref: string }

type ReviewDecksScreenOn = {
        readonly retry: () => void
        readonly setFilter: (value: string) => void
        readonly setTrack: (value: string) => void
        readonly toggle: (id: string) => void
        readonly undo: () => void
        readonly showAll: () => void
    }

type ReviewDecksScreenProps = {
        readonly header: ReviewDecksScreenPropsHeader
        readonly slot: DataSlot<ReadonlyArray<ReviewDeckRow>>
        readonly placeholder: ReadonlyArray<ReviewDeckRow>
        readonly slotLabels: SlotLabels
        readonly labels: ReviewDecksLabels
        readonly filter: ReviewDecksFilter
        readonly emptyKind: ReviewDecksEmpty
        readonly filterOptions: ReadonlyArray<ReviewDecksScreenPropsFilterOptionsItem>
        readonly track: string
        readonly trackOptions: ReadonlyArray<ReviewDecksScreenPropsTrackOptionsItem>
        readonly note: ReviewDecksNote | null
        readonly decksHref: string
    }

/** The decks screen: header, chips, the list and the note of the last change. */
export type ReviewDecksScreen = {
    readonly props: ReviewDecksScreenProps
    readonly on: ReviewDecksScreenOn
}

/** The state chips, in order. */
const FILTERS: ReadonlyArray<ReviewDecksFilter> = ["all", "added", "new"]

/** The chip a value names; anything else keeps every deck. */
const filterOf = (value: string): ReviewDecksFilter => FILTERS.find((each) => each === value) ?? "all"

type DeckRowContext = {
    readonly t: ReturnType<typeof useTranslations<"app.review.decks">>
    readonly difficulties: Readonly<Record<string, string>>
    readonly trackTitle: (slug: string) => string
    readonly pendingId: string | undefined
}

const deckRowOf = (deck: ReviewDeckSummaryView, ctx: DeckRowContext): ReviewDeckRow => ({
    id: deck.deckId,
    title: deck.title,
    description: deck.description,
    facts: [ctx.t("cards", { count: deck.cardCount }), ctx.difficulties[deck.difficulty.toLowerCase()] ?? deck.difficulty].join(" · "),
    tracks: deck.track.map((each) => ctx.trackTitle(each)),
    isAdded: deck.added,
    isPending: ctx.pendingId === deck.deckId,
    href: reviewDeckPath(deck.deckId),
})

const listOf = <T>(items: ReadonlyArray<T> | undefined): ReadonlyArray<T> => items ?? []

/** The connected decks screen: reads the decks, filters in the browser and adds or removes a deck with an undo. */
export const useReviewDecksScreen = (): ReviewDecksScreen => {
    const locale = useLocale()
    const t = useTranslations("app.review.decks")
    const word = useTranslations("app.review.difficulty")
    const trackTitle = useTrackTitle()
    const slotLabels = useSlotLabels()(t("emptyTitle"))
    const read = useQueryReviewDecksSwr(locale)
    const today = useQueryReviewTodaySwr(locale)
    const actions = useReviewDeckActions()
    const [filter, setFilter] = useState<ReviewDecksFilter>("all")
    const [track, setTrack] = useState("all")
    const [last, setLast] = useState<ReviewDeckSummaryView | undefined>(undefined)
    useDocumentTitle(t("pageTitle"))
    const library = slotOfSwr(read)
    const decks = listOf(read.data)
    const difficulties: Readonly<Record<string, string>> = { easy: word("easy"), medium: word("medium"), hard: word("hard") }
    const tracks = [...new Set(decks.flatMap((deck) => deck.track))].toSorted((a, b) => a.localeCompare(b))
    const added = decks.filter((deck) => deck.added)
    const countOf = (each: ReviewDecksFilter): number => {
        if (each === "all") return decks.length
        return each === "added" ? added.length : decks.length - added.length
    }
    const shown = decks.filter((deck) => (filter === "all" || (filter === "added") === deck.added) && (track === "all" || deck.track.includes(track)))
    const ctx: DeckRowContext = { t, difficulties, trackTitle, pendingId: actions.pendingId }
    const result = actions.result
    let note: ReviewDecksNote | null = null
    if (result?.kind === "failed") note = { title: t("failed"), text: "", isFailed: true }
    else if (result?.kind === "added" && last !== undefined) {
        note = { title: t("addedTitle", { title: last.title }), text: t("addedText", { count: result.count }), isFailed: false }
    }
    return {
        props: {
            header: {
                title: t("pageTitle"),
                meta: decks.length === 0 ? "" : t("meta", { total: decks.length, added: added.length, goal: today.data?.goal.daily ?? 10 }),
                rootHref: APP_ROUTES.review,
            },
            // No deck at all is the empty page; decks that the filters hide are a settled list with its own words.
            slot: "isEmpty" in library ? library : settledListSlot(mapSlot(library, () => shown.map((deck) => deckRowOf(deck, ctx)))),
            placeholder: REVIEW_DECKS_PLACEHOLDER,
            slotLabels: { ...slotLabels, error: t("errorTitle") },
            labels: reviewDecksLabelsOf(t),
            filter,
            emptyKind: emptyKindOf(added.length, filter, track),
            filterOptions: FILTERS.map((each) => ({ id: each, label: t(`filters.${each}`), count: countOf(each) })),
            track,
            trackOptions: [
                { id: "all", label: t("allTracks") },
                ...tracks.map((each) => ({ id: each, label: trackTitle(each) })),
            ],
            note,
            decksHref: APP_ROUTES.reviewDecks,
        },
        on: {
            retry: () => void read.mutate(),
            setFilter: (value) => setFilter(filterOf(value)),
            setTrack,
            toggle: (id) => {
                const deck = decks.find((each) => each.deckId === id)
                if (deck === undefined) return
                setLast(deck)
                actions.toggle(deck)
            },
            undo: () => {
                if (last !== undefined) actions.toggle({ ...last, added: true })
            },
            showAll: () => {
                setFilter("all")
                setTrack("all")
            },
        },
    }
}
