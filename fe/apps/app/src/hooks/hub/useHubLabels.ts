"use client"

import { useTranslations } from "next-intl"
import { APP_ROUTES } from "@/modules/routes"
import type { HubLabelSet } from "./hub.shared"

/** The weekly goals the learner may choose, as the back end accepts them. */
const GOAL_CHOICES: ReadonlyArray<number> = [2, 3, 4, 5, 6, 7]

/** Resolves the fixed words of the hub screen from the `app.hub` catalog; `problem` is why the chosen goal was refused. */
export const useHubLabels = (problem: string): HubLabelSet => {
    const t = useTranslations("app.hub")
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
                label: String(days),
            })),
            save: t("streak.goalSave"),
            cancel: t("streak.goalCancel"),
            problem,
        },
        experience: {
            verifiedLabel: t("experience.verified"),
            moreHref: APP_ROUTES.experience,
        },
        signedOut: { title: t("signedOut.title"), body: t("signedOut.body"), action: t("signedOut.action") },
    }
}
