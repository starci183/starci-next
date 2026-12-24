"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useSession, useViewerRoles } from "@/hooks/auth"
import {
    SIGNER_ROLES,
    signerRoleOf,
    useReviewDecision,
    useReviewPanelLabels,
    useReviewQueueViews,
    useReviewerAdmin,
} from "@/hooks/experience"
import { REVIEW_QUEUE_PLACEHOLDER } from "@/hooks/reviewQueue"
import { loadingSlot, mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryReviewQueueSwr } from "@/hooks/swr"
import { APP_ROUTES } from "@/modules/routes"
import type { DataSlot, ReviewQueueLabels, ReviewQueueScreenView } from "@/modules/types"
import { FIRST_FILTER, QUEUE_VIEW, REVIEWERS_VIEW, ReviewQueueBase } from "./component"

/** The fixed words of the queue page. */
const labelsOf = (
    t: ReturnType<typeof useTranslations<"app.experience.queue">>,
    crumb: ReturnType<typeof useTranslations<"app.experience.crumb">>,
): ReviewQueueLabels => ({
    title: t("title"),
    crumbLabel: crumb("label"),
    crumbProfile: crumb("profile"),
    listLabel: t("listLabel"),
    tabsLabel: t("tabsLabel"),
    viewsLabel: t("reviewViewsLabel"),
    queueView: t("queueViewTab"),
    reviewersLabel: t("tabReviewers"),
    empty: t("queueNoMatch"),
    emptyTitle: t("queueEmptyTitle"),
    emptyText: t("queueEmptyText"),
    toPending: t("queueEmptyToPending"),
    reviewersEmpty: t("reviewersEmpty"),
    preview: t("preview"),
    open: t("open"),
    endReviewer: t("endReviewer"),
    rowMenu: (name) => t("rowMenu", { name }),
})

/**
 * Experience review for the teacher and appointed reviewers. The role comes from the verified session and only chooses what to
 * draw; every door checks it again. A reader with no signer role gets the forbidden slot.
 */
export const ReviewQueue = () => {
    const t = useTranslations("app.experience.queue")
    const crumb = useTranslations("app.experience.crumb")
    const session = useSession()
    const role = signerRoleOf(useViewerRoles())
    const isTeacher = role === SIGNER_ROLES.teacher
    const [tab, setTab] = useState(FIRST_FILTER)
    const [selected, setSelected] = useState<string>()
    const queue = useQueryReviewQueueSwr(tab === REVIEWERS_VIEW ? FIRST_FILTER : tab, role !== undefined)
    const views = useReviewQueueViews(isTeacher)
    const currentId = selected ?? queue.data?.items[0]?.itemId
    const decision = useReviewDecision(currentId, () => queue.mutate())
    const admin = useReviewerAdmin(isTeacher, currentId, () => queue.mutate())
    const slotOf = (): DataSlot<ReviewQueueScreenView> => {
        if (session.status !== "signed-in" || (tab === REVIEWERS_VIEW && admin.names.isNaming)) return loadingSlot()
        if (role === undefined) return { isForbidden: true }
        const tabs = queue.data === undefined ? [] : views.queue(queue.data, selected).tabs
        if (tab === REVIEWERS_VIEW) return mapSlot(slotOfSwr(queue), () => views.reviewers(admin.names.appointed, tabs))
        return mapSlot(slotOfSwr(queue), (read) => views.queue(read, selected))
    }
    return (
        <ReviewQueueBase
            props={{
                slot: slotOf(),
                placeholder: REVIEW_QUEUE_PLACEHOLDER,
                slotLabels: {
                    ...useSlotLabels()(t("empty"), { title: t("queueErrorTitle"), text: t("queueErrorText") }),
                    forbidden: t("forbiddenTitle"),
                },
                exitLabel: t("backToProfile"),
                exitHref: APP_ROUTES.profile,
                meta: role === undefined || queue.data === undefined ? undefined : views.pageMeta(queue.data),
                labels: labelsOf(t, crumb),
                panelLabels: useReviewPanelLabels(),
                tab,
                isTeacher,
                decision,
                appoint: isTeacher ? admin.appointCard : undefined,
                ending: admin.ending,
                assign:
                    isTeacher && queue.data?.items.some((item) => item.itemId === currentId)
                        ? admin.assignCard
                        : undefined,
            }}
            on={{
                retry: () => void queue.mutate(),
                selectTab: (next) => {
                    setTab(next === QUEUE_VIEW ? FIRST_FILTER : next)
                    setSelected(undefined)
                    decision.clear()
                },
                preview: (itemId) => {
                    setSelected(itemId)
                    decision.clear()
                },
                editNote: decision.editNote,
                approve: decision.approve,
                giveBack: decision.giveBack,
                revoke: decision.revoke,
                askEndReviewer: admin.askEnd,
                askRevoke: decision.askRevoke,
                cancelRevoke: decision.cancelRevoke,
            }}
        />
    )
}
