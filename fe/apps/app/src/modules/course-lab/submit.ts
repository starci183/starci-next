import type { LabMatrixView, LabSubmissionView, LabSubmitView } from "@starci-next/ui"
import type { CourseLabCases, CourseLabDevice, CourseLabRead } from "./lab"
import type { CourseLabWords } from "./words"

const cellIdOf = (step: string, fault: string): string => `${step}-${fault}`

const cellNameOf = (id: string, lab: CourseLabRead, words: CourseLabWords): string => {
    const matrix = lab.matrix
    const cell = (matrix?.steps ?? [])
        .flatMap((step) => (matrix?.faults ?? []).map((fault) => ({ step, fault })))
        .find((each) => cellIdOf(each.step, each.fault) === id)
    return cell === undefined ? id : `${words.step(cell.step)} × ${words.fault(cell.fault)}`
}

const cellKindOf = (
    verdict: boolean | undefined,
    isGradingNow: boolean,
): "passed" | "failed" | "running" | "waiting" => {
    if (verdict !== undefined) return verdict ? "passed" : "failed"
    return isGradingNow ? "running" : "waiting"
}

const MARK_OF_CELL = { passed: "done", failed: "error", running: "running", waiting: undefined } as const

/** Builds the hidden grader matrix view for a lab submission. */
export const matrixOf = (
    lab: CourseLabRead,
    words: CourseLabWords,
    isGradingNow: boolean,
): LabMatrixView | undefined => {
    const matrix = lab.matrix
    if (matrix === null) return undefined
    const verdicts = new Map((lab.latestSubmission?.tests ?? []).map((test) => [test.id, test.passed]))
    const cells = matrix.steps.length * matrix.faults.length
    const passed = [...verdicts.values()].filter(Boolean).length
    return {
        faults: matrix.faults.map((fault) => ({ id: fault, label: words.fault(fault) })),
        rows: matrix.steps.map((step) => ({
            id: step,
            label: words.step(step),
            cells: matrix.faults.map((fault) => {
                const id = cellIdOf(step, fault)
                const kind = cellKindOf(verdicts.get(id), isGradingNow)
                return { id, state: MARK_OF_CELL[kind], stateLabel: words.cell(kind) }
            }),
        })),
        score: verdicts.size === 0 ? "" : words.submit.score(passed, cells),
    }
}

/** Builds the newest submission view for a lab. */
export const submissionOf = (
    lab: CourseLabRead,
    words: CourseLabWords,
    isGradingNow: boolean,
): LabSubmissionView | undefined => {
    const latest = lab.latestSubmission
    if (latest === null) return undefined
    const text = words.submit
    if (isGradingNow) return { outcome: "waiting", title: text.waitingTitle, description: text.waitingNote, failed: [] }
    if (latest.status === "rejected")
        return {
            outcome: "rejected",
            title: text.rejectedTitle,
            description: text.rejected(latest.rejectReason ?? null),
            failed: [],
        }
    if (latest.passed) return { outcome: "passed", title: text.passedTitle, description: text.gradedNote, failed: [] }
    return {
        outcome: "failed",
        title: text.failedTitle,
        description: text.gradedNote,
        failed: latest.tests.filter((test) => !test.passed).map((test) => cellNameOf(test.id, lab, words)),
    }
}

/** Builds the submit command state and precondition checklist for a lab. */
export const submitOf = (
    lab: CourseLabRead,
    cases: CourseLabCases | undefined,
    words: CourseLabWords,
    isSubmitting: boolean,
    isGradingNow: boolean,
    allGreen: boolean,
    device: CourseLabDevice,
): LabSubmitView => {
    const text = words.submit
    const reason = (() => {
        if (cases === undefined || cases.every((each) => each.lastRun === null)) return text.reasonNoRun
        if (!allGreen) return text.reasonRed
        return lab.connectionLost ? text.reasonLost : ""
    })()
    return {
        checks: [
            { id: "green", label: text.checkGreen, isMet: allGreen },
            { id: "machine", label: text.checkMachine, isMet: !lab.connectionLost && device === "online" },
        ],
        isDisabled: reason !== "",
        // The unticked line above already says that a case is still red: the command does not say it again.
        reason: reason === text.reasonRed ? "" : reason,
        isPending: isSubmitting || isGradingNow,
    }
}
