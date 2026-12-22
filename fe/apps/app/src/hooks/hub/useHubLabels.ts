"use client"

import { useTranslations } from "next-intl"
import { APP_ROUTES } from "@/modules/routes"
import type { HubLabelSet } from "./hub.shared"

/** The weekly goals the learner may choose, as the back end accepts them. */
const GOAL_CHOICES: ReadonlyArray<number> = [2, 3, 4, 5, 6, 7]

/** Resolves the fixed words of the hub screen from the `app.hub` catalog; `status` is the result of the last goal save. */
export const useHubLabels = (status: string): HubLabelSet => {
    const t = useTranslations("app.hub")
    const guide = useTranslations("app.guide")
    return {
        pageTitle: t("pageTitle"),
        path: {
            section: t("path.section"),
            goalTitle: t("path.goalTitle"),
            change: t("path.change"),
            title: t("path.title"),
            nextLabel: t("path.nextLabel"),
            continue: t("path.continue"),
            emptyBody: t("path.emptyBody"),
            choose: t("path.choose"),
        },
        next: { continue: t("next.continue"), done: t("today.titleDone") },
        todayLabel: t("today.eyebrow"),
        parts: {
            title: t("parts.title"),
            countedToday: t("parts.countedToday"),
            retry: t("parts.retry"),
            empty: t("parts.empty"),
        },
        streak: {
            title: t("streak.title"),
            weekTitle: t("streak.weekTitle"),
            figuresLabel: t("streak.figuresLabel"),
            dayStripLabel: t("streak.daysTitle"),
        },
        goal: {
            title: t("streak.editGoal"),
            close: t("streak.goalClose"),
            groupLabel: t("streak.goalLabel"),
            options: GOAL_CHOICES.map((days) => ({
                id: String(days),
                label: t("streak.goalOption", { count: days }),
            })),
            save: t("streak.goalSave"),
            cancel: t("streak.goalCancel"),
            status,
        },
        experience: {
            verifiedLabel: t("experience.verified"),
            moreHref: APP_ROUTES.experience,
        },
        guide: {
            trigger: guide("open"),
            title: guide("title"),
            description: guide("description"),
            close: guide("close"),
        },
        signedOut: { title: t("signedOut.title"), body: t("signedOut.body"), action: t("signedOut.action") },
    }
}
