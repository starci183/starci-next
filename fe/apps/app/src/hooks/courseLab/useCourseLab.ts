"use client"

import { useState } from "react"
import { RELAY_INSTALL_COMMAND, type LabBenchTab, type LabOsId } from "@starci-next/ui"
import { useSession } from "@/hooks/auth"
import { mapSlot, slotOfSwr } from "@/hooks/slot"
import { useQueryCourseCasesSwr, useQueryCourseLabSwr, useQueryRelayDevicesSwr } from "@/hooks/swr"
import {
    UNREAD_LAB_STATE,
    bodyOf,
    defaultDirOf,
    deviceOf,
    isDirValid,
    labNoticeOf,
    onlineMachineOf,
    placeholderBodyOf,
    stateOf,
    type CourseLabRead,
    type CourseLabStage,
} from "@/modules/course-lab"
import type { CourseLabParams, CourseLabPanelView, CourseLabScreen } from "./courseLab.shared"
import { useCourseLabCommands } from "./useCourseLabCommands"
import { useCourseLabLabels } from "./useCourseLabLabels"
import { useCourseLabPairing } from "./useCourseLabPairing"
import { useCourseLabRefusal } from "./useCourseLabRefusal"

/** The placeholder of the first read of a stage, drawn once. */
const PLACEHOLDERS: Readonly<Record<CourseLabStage, CourseLabPanelView>> = {
    setup: { body: placeholderBodyOf("setup"), notice: undefined },
    work: { body: placeholderBodyOf("work"), notice: undefined },
    submit: { body: placeholderBodyOf("submit"), notice: undefined },
}

/**
 * The lab of one lesson as the learner's machine last synced it, for the part a page shows (`stage`): the read, the commands,
 * the words and the summary the page gates on.
 */
export const useCourseLab = (params: CourseLabParams): CourseLabScreen => {
    const { courseId, lessonId, stage } = params
    const labels = useCourseLabLabels()
    const session = useSession()
    const isSignedIn = session.status === "signed-in"
    const [chosenPath, setChosenPath] = useState("")
    const [tab, setTab] = useState<LabBenchTab>("case")
    const [os, setOs] = useState<LabOsId>("windows")
    const [typedDir, setTypedDir] = useState<string | undefined>(undefined)
    const [isPolling, setIsPolling] = useState(false)
    const read = useQueryCourseLabSwr(courseId, lessonId, isSignedIn && courseId !== "" && lessonId !== "", isPolling)
    const devices = useQueryRelayDevicesSwr(isSignedIn)
    const cases = useQueryCourseCasesSwr(lessonId, isSignedIn && lessonId !== "", false).data?.cases
    const lab = read.data
    const syncedAt = lab?.lastSyncedAt ?? ""
    const dir = typedDir ?? defaultDirOf(courseId, lessonId)
    const refusal = useCourseLabRefusal({ notices: labels.words.notices, newCode: () => pairing.issue() })
    const commands = useCourseLabCommands({
        courseId,
        lessonId,
        hasLab: lab !== undefined,
        syncedAt,
        mutate: read.mutate,
        onSend: refusal.closeLast,
        onRefused: refusal.say,
    })
    if (commands.isBusy !== isPolling) setIsPolling(commands.isBusy)
    const isUnpaired = stage === "setup" && lab !== undefined && deviceOf(lab) === "none"
    const pairing = useCourseLabPairing(isUnpaired)
    const view = (each: CourseLabRead): CourseLabPanelView => ({
        body: bodyOf(
            stage,
            each,
            {
                words: labels.words,
                machine: onlineMachineOf(devices.data),
                faulty: params.faulty,
                caseResult: params.caseResult,
                chosenPath,
                tab,
                dir,
                isStartRequested: commands.isStartRequested,
                isSubmitting: commands.isSubmitting,
                cases,
            },
            {
                os,
                installCommand: RELAY_INSTALL_COMMAND,
                pairCommand: pairing.pairCommand,
                isIssuing: pairing.isIssuing,
            },
        ),
        notice: labNoticeOf({ lab: each, notices: labels.words.notices }),
    })
    const slot = mapSlot(slotOfSwr<CourseLabRead>(read), view)
    return {
        props: { lab: slot, placeholder: PLACEHOLDERS[stage], labels },
        on: {
            selectOs: setOs,
            newCode: pairing.issue,
            changeDir: setTypedDir,
            startLab: () => commands.start("start", isDirValid(dir) ? dir.trim() : defaultDirOf(courseId, lessonId)),
            selectFile: setChosenPath,
            selectTab: setTab,
            submit: () => commands.submit(params.hintsOpened, params.timeSpentMs),
            notice: (action) => {
                if (action === "reconnect") commands.start("other", undefined)
                if (action === "newCode") pairing.issue()
            },
            retry: () => void read.mutate(),
            runTests: commands.runTests,
            setChaos: commands.setChaos,
        },
        labState: lab === undefined ? UNREAD_LAB_STATE : stateOf(lab, cases),
    }
}
