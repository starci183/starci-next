"use client"

import { useFormatter, useTranslations } from "next-intl"
import type { LabNoticeView, LessonLabLabels, SlotLabels } from "@starci-next/ui"
import type { CourseLabNotices, CourseLabWords } from "@/modules/course-lab"
import { APP_ROUTES } from "@/modules/routes"
import { useSlotLabels } from "@/hooks/slot"
import { useCourseLabPanelLabels } from "./useCourseLabPanelLabels"

/** The words of the lab block: what the panel draws, what the builders word, the status of the read and the way out of a lock. */
export type CourseLabLabels = {
    readonly panel: LessonLabLabels
    readonly words: CourseLabWords
    readonly slot: SlotLabels
    readonly upgrade: string
    readonly plansHref: string
}

const STEP_IDS: ReadonlySet<string> = new Set(["order", "payment", "stock"])
const FAULT_IDS: ReadonlySet<string> = new Set(["fail-before", "lost-response", "crash", "dup"])

type RejectKey = "deviceKeyMissing" | "commitInvalid" | "timedOut" | "superseded" | "noReport" | "other"
type LabTranslator = ReturnType<typeof useTranslations<"app.courseLab">>

const rejectKeyOf = (reason: string | null): RejectKey => {
    if (reason === "device-key-missing") return "deviceKeyMissing"
    if (reason === "commit-invalid" || reason === "uncommitted") return "commitInvalid"
    if (reason === "no-readable-report") return "noReport"
    if (reason === "timed-out") return "timedOut"
    return reason === "superseded" ? "superseded" : "other"
}

const labNotice = (
    tone: LabNoticeView["tone"],
    title: string,
    description: string,
    action: LabNoticeView["action"],
): LabNoticeView => ({ tone, title, description, action })

const noticesOf = (t: LabTranslator): CourseLabNotices => {
    const retry = { id: "reconnect" as const, label: t("notice.retry"), href: undefined }
    return {
        lost: labNotice("negative", t("notice.lostTitle"), t("notice.lostText"), {
            id: "reconnect",
            label: t("notice.reconnect"),
            href: undefined,
        }),
        offline: labNotice("cautionary", t("notice.offlineTitle"), t("notice.offlineText"), retry),
        premium: labNotice("cautionary", t("notice.premiumTitle"), t("notice.premiumText"), {
            id: "link",
            label: t("notice.premiumAction"),
            href: APP_ROUTES.premium,
        }),
        key: labNotice("cautionary", t("notice.keyTitle"), t("notice.keyText"), {
            id: "link",
            label: t("notice.keyAction"),
            href: APP_ROUTES.devices,
        }),
        running: labNotice("cautionary", t("notice.runningTitle"), t("notice.runningText"), undefined),
        other: labNotice("negative", t("notice.otherTitle"), t("notice.otherText"), undefined),
        boot: labNotice("negative", t("notice.bootTitle"), t("notice.bootText"), retry),
        pair: labNotice("cautionary", t("notice.pairTitle"), t("notice.pairText"), undefined),
    }
}

const rejectWordOf = (t: LabTranslator, reason: string | null): string => {
    const key = rejectKeyOf(reason)
    if (key === "deviceKeyMissing") return t("submit.reject.deviceKeyMissing")
    if (key === "commitInvalid") return t("submit.reject.commitInvalid")
    if (key === "timedOut") return t("submit.reject.timedOut")
    if (key === "noReport") return t("submit.reject.noReport")
    return key === "superseded" ? t("submit.reject.superseded") : t("submit.reject.other")
}

/** Resolves every word of the lab block once: the panel labels, the words of the builders and the status copy. */
export const useCourseLabLabels = (): CourseLabLabels => {
    const t = useTranslations("app.courseLab")
    const format = useFormatter()
    const slotLabels = useSlotLabels()
    const panel = useCourseLabPanelLabels()
    const words: CourseLabWords = {
        stage: (id) => {
            if (id === "machine") return t("boot.stage.machine")
            if (id === "clone") return t("boot.stage.clone")
            if (id === "compose") return t("boot.stage.compose")
            return id === "seed" ? t("boot.stage.seed") : t("boot.stage.firstRun")
        },
        duration: (ms) => t("boot.duration", { seconds: format.number(ms / 1000, { maximumFractionDigits: 1 }) }),
        caseState: (state) => t(`work.case.state.${state}`),
        step: (id) => (STEP_IDS.has(id) ? t(`matrix.steps.${id}`) : id),
        fault: (id) => (FAULT_IDS.has(id) ? t(`matrix.faults.${id}`) : id),
        cell: (kind) => t(`submit.cell.${kind}`),
        dirInvalid: t("setup.dirInvalid"),
        time: (iso) => format.dateTime(new Date(iso), { timeStyle: "short" }),
        submit: {
            reasonNoRun: t("submit.reasonNoRun"),
            reasonRed: t("submit.reasonRed"),
            reasonLost: t("submit.reasonLost"),
            checkGreen: t("submit.checkGreen"),
            checkMachine: t("submit.checkMachine"),
            gradedNote: t("submit.gradedNote"),
            passedTitle: t("submit.passedTitle"),
            failedTitle: t("submit.failedTitle"),
            waitingTitle: t("submit.waitingTitle"),
            waitingNote: t("submit.waitingNote"),
            rejectedTitle: t("submit.rejectedTitle"),
            rejected: (reason) => rejectWordOf(t, reason),
            score: (passed, total) => t("submit.score", { passed, total }),
        },
        notices: noticesOf(t),
    }
    return {
        panel,
        words,
        slot: slotLabels(t("slot.empty")),
        upgrade: t("slot.upgrade"),
        plansHref: APP_ROUTES.premium,
    }
}
