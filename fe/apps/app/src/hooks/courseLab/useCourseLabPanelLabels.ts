"use client"

import { useTranslations } from "next-intl"
import type { LessonLabLabels } from "@starci-next/ui"

type LabTranslator = ReturnType<typeof useTranslations<"app.courseLab">>

const setupLabelsOf = (t: LabTranslator): LessonLabLabels["setup"] => ({
    title: t("setup.title"),
    machineTitle: t("setup.machineTitle"),
    note: t("setup.note"),
    osTabs: t("setup.osTabs"),
    os: [
        { id: "windows", label: t("setup.os.windows.label"), docker: t("setup.os.windows.docker") },
        { id: "macos", label: t("setup.os.macos.label"), docker: t("setup.os.macos.docker") },
        { id: "linux", label: t("setup.os.linux.label"), docker: t("setup.os.linux.docker") },
    ],
    installStep: t("setup.installStep"),
    pairStep: t("setup.pairStep"),
    codeNote: t("setup.codeNote"),
    newCode: t("setup.newCode"),
    connected: (machine) => (machine === "" ? t("setup.connected") : t("setup.connectedTo", { machine })),
    notConnected: t("setup.notConnected"),
    notPaired: t("relay.notPaired"),
    relayOn: t("relay.on"),
    relayOff: t("relay.off"),
    waiting: t("setup.waiting"),
    dirStep: t("setup.dirStep"),
    mcpTitle: t("setup.mcpTitle"),
    mcpNote: t("setup.mcpNote"),
    mcpSummary: t("setup.mcpSummary"),
    mcpCommand: "starci-relay mcp",
    dirLabel: t("setup.dirLabel"),
    dirNote: t("setup.dirNote"),
    start: t("setup.start"),
    restart: t("setup.restart"),
    portNote: t("setup.portNote"),
    starting: t("setup.starting"),
    startReason: t("setup.startReason"),
    startReasonOffline: t("setup.startReasonOffline"),
    copy: t("setup.copy"),
    copied: t("setup.copied"),
    copyFailed: t("setup.copyFailed"),
})

const workLabelsOf = (t: LabTranslator): LessonLabLabels["work"] => ({
    files: t("work.files"),
    learnerFile: t("work.learnerFile"),
    otherFile: t("work.otherFile"),
    omitted: t("work.omitted"),
    noFile: t("work.noFile"),
    title: t("work.title"),
    saveNote: t("work.saveNote"),
    benchTabs: t("work.benchTabs"),
    caseTab: t("work.caseTab"),
    logs: t("work.logs"),
    logsEmpty: t("work.logsEmpty"),
    lastSynced: (time) => t("work.lastSynced", { time }),
    relayOn: t("relay.on"),
    relayOff: t("relay.off"),
    codeCopy: t("work.codeCopy"),
    codeCopied: t("work.codeCopied"),
    codeCopyFailed: t("work.codeCopyFailed"),
    case: {
        title: t("work.case.title"),
        none: t("work.case.none"),
        notRun: t("work.case.notRun"),
        invariant: t("work.case.invariant"),
        compare: t("work.case.compare"),
        expected: t("work.case.expected"),
        actual: t("work.case.actual"),
    },
})

/** Resolves the translated labels for the lesson lab panel sections. */
export const useCourseLabPanelLabels = (): LessonLabLabels => {
    const t = useTranslations("app.courseLab")
    return {
        setup: setupLabelsOf(t),
        boot: {
            title: (machine) => (machine === "" ? t("boot.titleNoMachine") : t("boot.title", { machine })),
            doneTitle: (machine) => (machine === "" ? t("boot.doneTitleNoMachine") : t("boot.doneTitle", { machine })),
            firstTime: t("boot.firstTime"),
            plan: [
                t("boot.stage.machine"),
                t("boot.stage.clone"),
                t("boot.stage.compose"),
                t("boot.stage.seed"),
                t("boot.stage.firstRun"),
            ],
        },
        ready: {
            title: t("ready.title"),
            openFile: (file) => t("ready.openFile", { file }),
            openAny: t("ready.openAny"),
        },
        work: workLabelsOf(t),
        submit: {
            title: t("submit.title"),
            note: t("submit.note"),
            checksTitle: t("submit.checksTitle"),
            checkMet: t("submit.checkMet"),
            checkUnmet: t("submit.checkUnmet"),
            matrix: t("submit.matrix"),
            fault: t("submit.fault"),
            submit: t("submit.submit"),
            resubmit: t("submit.resubmit"),
            graded: t("submit.graded"),
            failedHidden: t("submit.failedHidden"),
        },
        waiting: { title: t("waiting.title"), text: t("waiting.text") },
    }
}
