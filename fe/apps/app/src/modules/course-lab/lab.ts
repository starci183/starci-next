import type {
    LabBody,
    LabBootView,
    LabCaseResultView,
    LabCaseState,
    LabOsId,
    LabSetupBody,
    LabStageView,
    LabSubmitBody,
    LabWorkBody,
} from "@starci-next/ui"
import type { CourseCasesQuery, CourseLabQuery } from "@/modules/api"
import { matrixOf, submissionOf, submitOf } from "./submit"
import type { CourseLabWords } from "./words"

/** The lab of one lesson as the learner machine last synced it. */
export type CourseLabRead = CourseLabQuery["courseLab"]

/**
 * Where the learner stands in each case (the `courseCases` read). The submit gate reads these, not the lab's `tests`: a lab@2 lab records
 * its runs per case, so `tests` stays empty while every case is green.
 */
export type CourseLabCases = CourseCasesQuery["courseCases"]["cases"]

/** The boot stages in the order the machine reports them. */
export const BOOT_STAGE_IDS: readonly ["machine", "clone", "compose", "seed", "first-run"] = [
    "machine",
    "clone",
    "compose",
    "seed",
    "first-run",
]

/** The lines of a service log the panel keeps: the last ones. */
const LOG_LINES = 30

/** The longest folder text the relay takes, the same bound as its own check. */
const DIR_MAX = 260

/** Where the machine stands for this lab: none paired, paired but off, or online. */
export type CourseLabDevice = "none" | "offline" | "online"

/** How far the lab on the machine is. */
export type CourseLabPhase = "setup" | "booting" | "ready"

/** The part of the lab a page shows: the setup page, the lab column of a loop page, or the submit page. */
export type CourseLabStage = "setup" | "work" | "submit"

/** The device of the read; a value the contract does not name counts as none. */
export const deviceOf = (lab: CourseLabRead): CourseLabDevice => {
    if (lab.device === "offline" || lab.device === "online") return lab.device
    return "none"
}

/** The phase of the read; a value the contract does not name counts as setup. */
export const phaseOf = (lab: CourseLabRead): CourseLabPhase => {
    if (lab.phase === "booting" || lab.phase === "ready") return lab.phase
    return "setup"
}

/** What a page needs to know of the lab to gate its own steps. */
export type CourseLabState = {
    /** True once a machine is paired (online or not). */
    readonly isPaired: boolean
    readonly phase: CourseLabPhase
    /** True when every happy and unhappy case is green. */
    readonly isAllGreen: boolean
}

/** True when the lab has cases and every one is green: the same rule the server checks before it accepts a submission. */
export const isAllGreen = (cases: CourseLabCases | undefined): boolean =>
    cases !== undefined && cases.length > 0 && cases.every((each) => each.status === "green")

/** The summary of a read for the page that gates on it. */
export const stateOf = (lab: CourseLabRead, cases: CourseLabCases | undefined): CourseLabState => ({
    isPaired: deviceOf(lab) !== "none",
    phase: phaseOf(lab),
    isAllGreen: isAllGreen(cases),
})

/** The state before the first read: nothing paired, nothing started, nothing green. */
export const UNREAD_LAB_STATE: CourseLabState = { isPaired: false, phase: "setup", isAllGreen: false }

/** The folder a lab goes in when the learner types none: `~/starci/<course>/<lesson>`. */
export const defaultDirOf = (courseId: string, lessonId: string): string => `~/starci/${courseId}/${lessonId}`

/** True when a folder text can go to the relay: not blank, within the bound and a single line. */
export const isDirValid = (dir: string): boolean => dir.trim() !== "" && dir.length <= DIR_MAX && !/\p{Cc}/u.test(dir)

/** A faulty place of the lab the lesson page points at: a file and its marked lines (a number, or a first and last line). */
export type CourseLabFaulty = {
    readonly file: string
    readonly lines: ReadonlyArray<number | readonly [number, number]>
}

/** The current case, which the page passes in: its title, where it stands and, when red, the invariant that failed with what was expected and found. */
export type CourseLabCaseResult = {
    readonly title: string
    readonly status: LabCaseState
    readonly invariant: string
    /** Every broken condition in words; the panel lists these and falls back to `invariant` when empty. */
    readonly invariants: ReadonlyArray<string>
    readonly expected: string
    readonly actual: string
}

/** Whether a mirrored path is the file a name points at: the same path, or the same file under a folder. */
const isFileOf = (path: string, file: string): boolean => path === file || path.endsWith(`/${file}`)

/** The lines to mark in a file: every faulty entry that names it. */
const marksOf = (path: string, faulty: ReadonlyArray<CourseLabFaulty>) =>
    faulty.filter((each) => isFileOf(path, each.file)).flatMap((each) => each.lines)

/** The extension of a path, for the language badge of the code block. */
const languageOf = (path: string): string => path.slice(path.lastIndexOf(".") + 1)

/** The file the lab opens on: the ONE learner file when the machine has it, else the first faulty file, else the first file. */
export const defaultPathOf = (lab: CourseLabRead, faulty: ReadonlyArray<CourseLabFaulty>): string => {
    const paths = lab.files.map((file) => file.path)
    const learner = lab.learnerFile ?? undefined
    const learnerPath = learner === undefined ? undefined : paths.find((path) => isFileOf(path, learner))
    const faultyPath = paths.find((path) => faulty.some((each) => isFileOf(path, each.file)))
    return learnerPath ?? faultyPath ?? paths[0] ?? ""
}

/** One boot stage: the one the machine reported, or a waiting one for what it has not reached. */
const stageOf = (id: string, lab: CourseLabRead, words: CourseLabWords): LabStageView => {
    const reported = lab.boot.find((each) => each.stage === id)
    const state = (() => {
        if (reported === undefined) return "waiting" as const
        if (reported.status === "done") return "done" as const
        return reported.status === "failed" ? ("error" as const) : ("running" as const)
    })()
    return {
        id,
        label: words.stage(id),
        state,
        duration: reported === undefined ? "" : words.duration(reported.durationMs),
        detail: reported?.detail ?? "",
    }
}

/**
 * The boot of a run the machine has not reported yet: every stage waiting, or, once the learner pressed start, the first one running. The
 * last run's times never stand in for this one's.
 */
const freshBootOf = (machine: string, words: CourseLabWords, isStarting: boolean): LabBootView => ({
    machine,
    stages: BOOT_STAGE_IDS.map((id, index) => ({
        id,
        label: words.stage(id),
        state: isStarting && index === 0 ? ("running" as const) : ("waiting" as const),
        duration: "",
        detail: "",
    })),
})

/** True when a boot stage failed. */
export const hasBootFailed = (lab: CourseLabRead): boolean => lab.boot.some((stage) => stage.status === "failed")

/** The boot progress: every stage in order, with the machine it runs on. */
const bootOf = (lab: CourseLabRead, machine: string, words: CourseLabWords): LabBootView => ({
    machine,
    stages: BOOT_STAGE_IDS.map((id) => stageOf(id, lab, words)),
})

/** True while the newest submission waits for the machine to grade it. */
export const isGrading = (lab: CourseLabRead): boolean =>
    lab.latestSubmission?.status === "queued" || lab.latestSubmission?.status === "running"

/** What a page of the lab needs besides the read: the words, what the learner picked and what is in flight. */
export type CourseLabContext = {
    readonly words: CourseLabWords
    /** The name of the online machine; empty when none is online. */
    readonly machine: string
    readonly faulty: ReadonlyArray<CourseLabFaulty>
    /** The current case the page passes in, or undefined when it shows none. */
    readonly caseResult: CourseLabCaseResult | undefined
    /** The file the learner picked; empty or unknown opens the default one. */
    readonly chosenPath: string
    readonly tab: "case" | "logs"
    /** The folder text in the field of the setup page. */
    readonly dir: string
    /** True from the moment the lab was asked to start until the machine answers. */
    readonly isStartRequested: boolean
    readonly isSubmitting: boolean
    /** Where the learner stands in each case; undefined until the `courseCases` read answers. */
    readonly cases: CourseLabCases | undefined
}

/** What the pairing step shows. */
export type CourseLabPairing = {
    readonly os: LabOsId
    readonly installCommand: string
    readonly pairCommand: string
    readonly isIssuing: boolean
}

/** The current case as the panel draws it: the page's words and the state in the app's words. */
const caseViewOf = (result: CourseLabCaseResult | undefined, words: CourseLabWords): LabCaseResultView | undefined =>
    result === undefined
        ? undefined
        : {
              title: result.title,
              state: result.status,
              stateLabel: words.caseState(result.status),
              invariant: result.status === "failed" ? result.invariant : "",
              invariants: result.status === "failed" ? result.invariants : [],
              expected: result.status === "failed" ? result.expected : "",
              actual: result.status === "failed" ? result.actual : "",
          }

/** The setup page: the steps, the boot progress once the lab was asked to start and the closing line once it is ready. */
const setupBodyOf = (lab: CourseLabRead, context: CourseLabContext, pairing: CourseLabPairing): LabSetupBody => {
    const device = deviceOf(lab)
    const phase = phaseOf(lab)
    // The last run's report is stale while a new start waits for the machine's first sync (owner 2026-11-28: the rail kept the old times
    // and the old "Lab ready" during a new build), and with no machine paired at all; a run the machine already reports live is not.
    const isStale = device === "none" || (context.isStartRequested && phase !== "booting")
    return {
        shape: "setup",
        setup: {
            ...pairing,
            isPaired: device !== "none",
            isOnline: device === "online",
            machine: context.machine,
            dir: context.dir,
            dirError: isDirValid(context.dir) ? "" : context.words.dirInvalid,
            isStarting: context.isStartRequested,
        },
        // The five things the relay does stand on the page before the button is pressed, each waiting, so the learner knows what pressing does.
        boot: isStale ? freshBootOf(context.machine, context.words, context.isStartRequested) : bootOf(lab, context.machine, context.words),
        // The closing line is this run's: hidden while a new run is on its way or with no machine, so its arrival is the moment to celebrate.
        ready: phase === "ready" && !isStale ? { learnerFile: lab.learnerFile ?? "" } : undefined,
    }
}

/** The lab column of a loop page: the learner file as read-only code, the current case and the logs. */
const workBodyOf = (lab: CourseLabRead, context: CourseLabContext): LabWorkBody => {
    const { words } = context
    const paths = lab.files.map((file) => file.path)
    const selectedPath = paths.includes(context.chosenPath) ? context.chosenPath : defaultPathOf(lab, context.faulty)
    const file = lab.files.find((each) => each.path === selectedPath)
    const learner = lab.learnerFile ?? ""
    return {
        shape: "work",
        work: {
            files: paths,
            selectedPath,
            code:
                file === undefined
                    ? undefined
                    : {
                          path: file.path,
                          language: languageOf(file.path),
                          code: file.text ?? "",
                          highlightLines: marksOf(file.path, context.faulty),
                          isOmitted: file.text === null,
                          isLearnerFile: learner !== "" && isFileOf(file.path, learner),
                      },
            caseResult: caseViewOf(context.caseResult, words),
            logs: lab.logs.map((log) => ({ service: log.service, lines: log.lines.slice(-LOG_LINES) })),
            tab: context.tab,
            lastSynced: lab.lastSyncedAt === null ? "" : words.time(lab.lastSyncedAt),
            isOnline: deviceOf(lab) === "online",
        },
    }
}

/** The submit page: the hidden matrix, the grading command and the newest submission. */
const submitBodyOf = (lab: CourseLabRead, context: CourseLabContext): LabSubmitBody => {
    const grading = isGrading(lab)
    return {
        shape: "submit",
        matrix: matrixOf(lab, context.words, grading),
        submit: submitOf(
            lab,
            context.cases,
            context.words,
            context.isSubmitting,
            grading,
            isAllGreen(context.cases),
            deviceOf(lab),
        ),
        submission: submissionOf(lab, context.words, grading),
    }
}

/**
 * What the lab draws for the stage a page shows: the setup page always (its steps, boot and closing line); the lab column of a loop
 * page and the submit page once the first run is done, and a line that points back to the setup before.
 */
export const bodyOf = (
    stage: CourseLabStage,
    lab: CourseLabRead,
    context: CourseLabContext,
    pairing: CourseLabPairing,
): LabBody => {
    if (stage === "setup") return setupBodyOf(lab, context, pairing)
    // The submit page always shows what grading needs (owner 2026-11-28): its conditions say what is missing, the button stays locked.
    if (stage === "submit") return submitBodyOf(lab, context)
    if (phaseOf(lab) !== "ready") return { shape: "waiting" }
    return workBodyOf(lab, context)
}

/** The placeholder of the first read for a stage: the ready body of the same shape with blank words, so the skeleton is the ready tree. */
export const placeholderBodyOf = (stage: CourseLabStage): LabBody => {
    if (stage === "setup")
        return {
            shape: "setup",
            setup: {
                os: "windows",
                installCommand: " ".repeat(28),
                pairCommand: "",
                isIssuing: false,
                isPaired: false,
                isOnline: false,
                machine: "",
                dir: " ".repeat(24),
                dirError: "",
                isStarting: false,
            },
            boot: undefined,
            ready: undefined,
        }
    if (stage === "work")
        return {
            shape: "work",
            work: {
                files: [1, 2, 3].map((index) => `placeholder-${index}`),
                selectedPath: "placeholder-1",
                code: {
                    path: " ".repeat(16),
                    language: "",
                    code: "\n\n\n\n\n\n",
                    highlightLines: [],
                    isOmitted: false,
                    isLearnerFile: true,
                },
                caseResult: undefined,
                logs: [],
                tab: "case",
                lastSynced: "",
                isOnline: false,
            },
        }
    return {
        shape: "submit",
        matrix: undefined,
        submit: { checks: [], isDisabled: true, reason: "", isPending: false },
        submission: undefined,
    }
}

type OnlineMachineOfItem = { readonly name: string; readonly online: boolean }

/** The name of the online machine of the learner, or an empty string when none of them is online. */
export const onlineMachineOf = (
    devices: ReadonlyArray<OnlineMachineOfItem> | undefined,
): string => devices?.find((device) => device.online)?.name ?? ""
