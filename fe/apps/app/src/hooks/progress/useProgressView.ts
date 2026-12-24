"use client"

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { HIDDEN_SHARDS } from "@/hooks/hub"
import { mapSlot, slotOfSwr } from "@/hooks/slot"
import { useQueryLearnerProgressSwr, type LearnerProgress } from "@/hooks/swr"
import type { DataSlot, ProgressLabels, ProgressPageView } from "@/modules/types"
import { harnessOf } from "@/hooks/progressHarness"
import { projectsOf } from "@/hooks/progressProjects"
import { practiceOf } from "@/hooks/progressPractice"
import { activityOf, reviewOf, waitingOf } from "@/hooks/progressReview"
import { APP_ROUTES } from "@/modules/routes"
import type { ProgressFormatter, ProgressTranslate } from "@/hooks/progressWords"

/** The ribbon: the figures that stand on proof or on real work; a figure whose source could not be read is left out. */
const ribbonOf = (t: ProgressTranslate, data: LearnerProgress): ProgressPageView["ribbon"] => [
    { id: "proved", term: t("ribbon.proved"), value: data.ribbon.provedConcepts },
    { id: "streak", term: t("ribbon.streak"), value: data.ribbon.streak, unit: t("ribbon.days") },
    ...(data.harness === null ? [] : [{ id: "builds", term: t("ribbon.builds"), value: data.ribbon.buildsDone }]),
]

/** Whether nothing has been measured yet: no lesson, proof, build, solved problem, review or activity. */
const isFirstVisitOf = (data: LearnerProgress): boolean =>
    data.ribbon.provedConcepts === 0 &&
    data.ribbon.streak === 0 &&
    data.ribbon.lessonsDone === 0 &&
    data.ribbon.buildsDone === 0 &&
    (data.practice?.acceptedCount ?? 0) === 0 &&
    (data.review?.doneToday ?? 0) === 0 &&
    data.activity.length === 0

/** The other ways in a learner with nothing measured is shown, beside the primary one (Essentials); a part home hides is not offered. */
const invitationsOf = (t: ProgressTranslate): NonNullable<ProgressPageView["firstVisit"]> =>
    [
        {
            id: "practice",
            title: t("firstVisit.practice.title"),
            description: t("firstVisit.practice.text"),
            href: APP_ROUTES.practice,
            action: { label: t("firstVisit.start"), href: APP_ROUTES.practice, endArrow: true },
        },
        {
            id: "review",
            title: t("firstVisit.review.title"),
            description: t("firstVisit.review.text"),
            href: APP_ROUTES.review,
            action: { label: t("firstVisit.start"), href: APP_ROUTES.review, endArrow: true },
        },
    ].filter((way) => !HIDDEN_SHARDS.has(way.id))

/** The answer of the closed activity row: how many entries, and when the newest was. */
const activitySummaryOf = (t: ProgressTranslate, activity: ProgressPageView["activity"]): string => {
    const [newest] = activity
    return newest === undefined
        ? t("activity.empty")
        : t("activity.summary", { count: activity.length, when: newest.when })
}

/** The whole page in words. */
const viewOf = (t: ProgressTranslate, format: ProgressFormatter, data: LearnerProgress): ProgressPageView => {
    const activity = activityOf(t, format, data.activity)
    return {
        ribbon: ribbonOf(t, data),
        harness: harnessOf(t, data.harness),
        projects: projectsOf(t, data),
        practice: HIDDEN_SHARDS.has("practice") ? undefined : practiceOf(t, data.practice),
        review: HIDDEN_SHARDS.has("review") ? undefined : reviewOf(t, data.review),
        activity,
        activitySummary: activitySummaryOf(t, activity),
        waiting: HIDDEN_SHARDS.has("review") ? null : waitingOf(t, data.review),
        firstVisit: isFirstVisitOf(data) ? invitationsOf(t) : null,
        isFree: data.plan !== "premium",
    }
}

/** The fixed words of the page. */
const labelsOf = (t: ProgressTranslate): ProgressLabels => ({
    title: t("title"),
    description: t("description"),
    descriptionFree: t("descriptionFree"),
    descriptionFirst: t("descriptionFirst"),
    loading: t("loading"),
    crumbLabel: t("crumb.label"),
    crumbProfile: t("crumb.profile"),
    crumbHref: APP_ROUTES.profile,
    crumbSelf: t("pageTitleShort"),
    ribbonLabel: t("ribbon.label"),
    harnessTitle: t("harness.title"),
    projectsTitle: t("projects.title"),
    practiceTitle: t("practice.title"),
    reviewTitle: t("review.title"),
    activityTitle: t("activity.title"),
    activityLabel: t("activity.label"),
    activityEmpty: t("activity.empty"),
    unavailable: t("unavailable"),
    pageError: t("pageError"),
    pageErrorText: t("pageErrorText"),
    retry: t("retry"),
    firstVisitTitle: t("firstVisit.title"),
    firstVisitText: t("firstVisit.text"),
    firstVisitAction: t("firstVisit.essentials.action"),
    firstVisitHref: APP_ROUTES.essentials,
    firstVisitOthers: t("firstVisit.others"),
    waitingTitle: t("waiting.title"),
    waitingAction: t("waiting.action"),
    detailsLabel: t("detailsLabel"),
})

/** What the progress page holds: its words, its slot and the way to read again. */
export type ProgressPageState = {
    readonly labels: ProgressLabels
    readonly slot: DataSlot<ProgressPageView>
    readonly pageTitle: string
    readonly retry: () => void
}

/** Reads the progress of the learner in the language of the page and words it. */
export const useProgressView = (): ProgressPageState => {
    const t = useTranslations("app.progress")
    const format = useFormatter()
    const read = useQueryLearnerProgressSwr(useLocale())
    return {
        labels: labelsOf(t),
        slot: mapSlot(slotOfSwr(read), (data) => viewOf(t, format, data)),
        pageTitle: t("pageTitle"),
        retry: () => void read.mutate(),
    }
}
