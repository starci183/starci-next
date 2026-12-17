"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import {
    useMutateSetReviewGoalSwr,
    useQueryReviewDecksSwr,
    useQueryReviewStatsSwr,
    useQueryReviewTodaySwr,
    useQueryStreakSwr,
} from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { APP_ROUTES } from "@/modules/routes"
import type { DataSlot, SlotLabels } from "@/modules/types"
import { reviewHubHeaderOf, reviewHubLabelsOf, reviewHubViewOf } from "./reviewHub.shared"

/** What the day looks like: cards to review, the goal met, nothing due, or no deck added yet. */
export type ReviewHubState = "due" | "done" | "nothing" | "first"

/** One number of the strip under the header. */
export type ReviewHubFigure = { readonly id: string; readonly term: string; readonly value: string }

/** One card of the list of the next cards. */
export type ReviewHubRow = {
    readonly id: string
    readonly title: string
    readonly description: string
    readonly badge: string
    readonly tone: "warning" | "accent" | "neutral"
}

/** One deck of the learner in the rail. */
export type ReviewHubDeck = {
    readonly id: string
    readonly title: string
    readonly description: string
    readonly href: string
}

type ReviewHubViewBarsItem = {
        readonly id: string
        readonly label: string
        readonly value: number
        readonly valueLabel: string
    }

/** The day as the hub draws it. */
export type ReviewHubView = {
    readonly state: ReviewHubState
    readonly figures: ReadonlyArray<ReviewHubFigure>
    readonly rows: ReadonlyArray<ReviewHubRow>
    readonly total: number
    readonly moreLine: string
    readonly goalDaily: number
    readonly goalLine: string
    /** 0 to 100, how much of the daily goal is done. */
    readonly goalPercent: number
    readonly streakLine: string
    readonly decks: ReadonlyArray<ReviewHubDeck>
    readonly bars: ReadonlyArray<ReviewHubViewBarsItem>
}

type ReviewHubHeaderPrimary = { readonly label: string; readonly href: string; readonly intent: "commit" | "neutral" }

/** The header: title, facts line and the one command. */
export type ReviewHubHeader = {
    readonly title: string
    readonly meta: string
    readonly primary: ReviewHubHeaderPrimary | null
}

/** The words of the hub. */
export type ReviewHubLabels = Readonly<
    Record<
        | "figuresLabel" | "listTitle" | "listLabel" | "doneTitle" | "doneBody" | "nothingTitle" | "nothingBody"
        | "nothingAction" | "recallTitle" | "recallLabel" | "recallNote" | "recallEmpty" | "goalTitle"
        | "goalChange" | "decksTitle" | "decksManage" | "decksEmpty" | "decksAddFirst" | "howTitle" | "howBody"
        | "goalFirstTitle" | "goalFirstNote" | "dialogTitle" | "dialogBody" | "dialogCancel" | "dialogSave"
        | "dialogOther" | "dialogOtherLabel" | "goalOptionsLabel" | "errorText" | "saveFailed" | "recallError",
        string
    >
>

type ReviewHubScreenPropsGoalOptionsItem = { readonly id: string; readonly label: string }

type ReviewHubScreenOn = {
    readonly retry: () => void; readonly openGoal: () => void; readonly closeGoal: () => void
    readonly chooseGoal: (value: string) => void; readonly setCustom: (value: number) => void
    readonly saveGoal: () => void; readonly quickGoal: (value: string) => void
}

type ReviewHubScreenProps = {
        readonly header: ReviewHubHeader
        readonly slot: DataSlot<ReviewHubView>
        readonly placeholder: ReviewHubView
        readonly slotLabels: SlotLabels
        readonly labels: ReviewHubLabels
        readonly goalOptions: ReadonlyArray<ReviewHubScreenPropsGoalOptionsItem>
        readonly goalChoice: string
        readonly goalCustom: number
        readonly isGoalOpen: boolean
        readonly isGoalSaving: boolean
        readonly isGoalFailed: boolean
        readonly sessionHref: string
        readonly decksHref: string
    }

/** The hub screen: the day, its header, the goal dialog and its commands. */
export type ReviewHubScreen = {
    readonly props: ReviewHubScreenProps
    readonly on: ReviewHubScreenOn
}

/** The same-shape day the skeleton draws while the first read runs. */
const REVIEW_HUB_PLACEHOLDER: ReviewHubView = {
    state: "due",
    figures: [1, 2, 3].map((n) => ({ id: `placeholder-${n}`, term: "", value: "xx" })),
    rows: [1, 2, 3].map((n) => ({ id: `placeholder-${n}`, title: "xxxxxxxxxxxxxxxxxxxxxxxx", description: "xxxxxxxxxxxxxxxx", badge: "xxxxxx", tone: "neutral" })),
    total: 3,
    moreLine: "xxxxxxxx",
    goalDaily: 10,
    goalLine: "xxxxxxxx",
    goalPercent: 0,
    streakLine: "xxxxxxxxxxxxxxxx",
    decks: [1, 2].map((n) => ({ id: `placeholder-${n}`, title: "xxxxxxxxxx", description: "xx", href: "/" })),
    bars: [1, 2, 3, 4].map((n) => ({ id: `placeholder-${n}`, label: "", value: 50, valueLabel: "" })),
}

/** The goal values the dialog and the first-visit chips offer. */
const GOALS: ReadonlyArray<number> = [5, 10, 20, 30]

/** The connected review hub: reads today, the stats, the decks and the streak and words the day. */
export const useReviewHubScreen = (): ReviewHubScreen => {
    const locale = useLocale()
    const t = useTranslations("app.review.hub")
    const slotLabels = useSlotLabels()(t("nothingTitle"))
    const read = useQueryReviewTodaySwr(locale)
    const stats = useQueryReviewStatsSwr()
    const decks = useQueryReviewDecksSwr(locale)
    const streak = useQueryStreakSwr()
    const writer = useMutateSetReviewGoalSwr()
    const [isGoalOpen, setIsGoalOpen] = useState(false)
    const [choice, setChoice] = useState("10")
    const [custom, setCustom] = useState(10)
    const [isFailed, setIsFailed] = useState(false)
    useDocumentTitle(t("pageTitle"))
    const today = read.data
    const mine = decks.data === undefined ? [] : decks.data.filter((deck) => deck.added)
    const current = streak.data?.current ?? 0
    const slot = mapSlot(slotOfSwr(read), (data) =>
        reviewHubViewOf({ data, mine, hasDecks: decks.data !== undefined, current, stats: stats.data, t }),
    )
    const view = "items" in slot ? slot.items : undefined
    const header = reviewHubHeaderOf(view, today, current, t)
    const save = (value: number): void => {
        setIsFailed(false)
        void writer
            .trigger({ daily: value })
            .then(() => {
                setIsGoalOpen(false)
                return read.mutate()
            })
            .catch(() => setIsFailed(true))
    }
    return {
        props: {
            header,
            slot,
            placeholder: REVIEW_HUB_PLACEHOLDER,
            slotLabels: { ...slotLabels, error: t("errorTitle") },
            labels: reviewHubLabelsOf(t),
            goalOptions: [
                ...GOALS.map((value) => ({ id: `${value}`, label: t("goalOption", { count: value }) })),
                { id: "other", label: t("dialogOther") },
            ],
            goalChoice: choice,
            goalCustom: custom,
            isGoalOpen,
            isGoalSaving: writer.isMutating,
            isGoalFailed: isFailed,
            sessionHref: APP_ROUTES.reviewSession,
            decksHref: APP_ROUTES.reviewDecks,
        },
        on: {
            retry: () => void read.mutate(),
            openGoal: () => {
                setChoice(GOALS.includes(today?.goal.daily ?? 10) ? `${today?.goal.daily ?? 10}` : "other")
                setCustom(today?.goal.daily ?? 10)
                setIsFailed(false)
                setIsGoalOpen(true)
            },
            closeGoal: () => setIsGoalOpen(false),
            chooseGoal: setChoice,
            setCustom,
            saveGoal: () => save(choice === "other" ? custom : Number(choice)),
            quickGoal: (value) => save(Number(value)),
        },
    }
}
