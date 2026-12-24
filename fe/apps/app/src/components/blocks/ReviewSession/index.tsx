"use client"

import { useIsPhone } from "@/hooks/publicCv"
import { useReviewSessionView } from "@/hooks/reviewView"
import { APP_ROUTES } from "@/modules/routes"
import { REVIEW_SESSION_PLACEHOLDER, ReviewSessionBase } from "./component"

/** The connected review session: walks the queue of today and hands the resolved screen to its pure half. */
export const ReviewSession = () => {
    const view = useReviewSessionView()
    // A phone has no keyboard, so the key hints are left unsaid there.
    const isPhone = useIsPhone()
    return (
        <ReviewSessionBase
            props={{
                slot: view.slot,
                placeholder: REVIEW_SESSION_PLACEHOLDER,
                slotLabels: view.slotLabels,
                percent: view.percent,
                labels: isPhone ? { ...view.labels, spaceHint: "", shortcuts: "" } : view.labels,
                learnHref: APP_ROUTES.home,
                todayHref: APP_ROUTES.review,
            }}
            on={{
                setNote: view.setNote,
                pick: view.pick,
                flip: view.flip,
                submitAnswer: view.submitAnswer,
                grade: view.grade,
                skip: view.skip,
                retry: view.retry,
                reload: view.reload,
            }}
        />
    )
}
