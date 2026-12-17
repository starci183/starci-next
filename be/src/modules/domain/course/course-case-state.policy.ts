import { isRecord } from "@modules/platform/primitives"
import type { CaseMark, CaseRun } from "./course-case.policy"
import type { CourseCaseRunEntity } from "./persistence/entities/course-case-run.entity"
import type { CourseCaseMarkEntity } from "./persistence/entities/course-case-mark.entity"
import type { CourseFailure, CourseRunStatus } from "./course-lab.contracts"

const runStatusOf = (raw: string): CourseRunStatus => {
    if (raw === "green" || raw === "red") return raw
    return "error"
}

const invariantsOf = (raw: Record<string, unknown>, invariant: string | null): ReadonlyArray<string> => {
    if (Array.isArray(raw.invariants)) {
        return raw.invariants.filter((item): item is string => typeof item === "string")
    }
    return invariant === null ? [] : [invariant]
}

const failureOf = (raw: Record<string, unknown> | null): CourseFailure | null => {
    if (raw === null) return null
    const invariant = typeof raw.invariant === "string" ? raw.invariant : null
    const invariants = invariantsOf(raw, invariant)
    const message = typeof raw.message === "string" ? raw.message : ""
    const expected = typeof raw.expected === "string" ? raw.expected : null
    const actual = typeof raw.actual === "string" ? raw.actual : null
    return { invariant, invariants, message, expected, actual }
}

/** Maps a stored mark entity to the pure CaseMark model. */
export const toCaseMark = (row: CourseCaseMarkEntity): CaseMark => ({
    caseId: row.caseId,
    hintsOpened: row.hintsOpened,
    everGreen: row.everGreen,
    solutionOpened: row.solutionOpened,
    predictedOption: row.predictedOption,
    hintOpenedAt: row.hintOpenedAt === null ? null : row.hintOpenedAt.toISOString(),
    assisted: row.assisted,
})

/** Maps a stored run entity to the pure CaseRun model. */
export const toCaseRun = (row: CourseCaseRunEntity): CaseRun => ({
    caseId: row.caseId,
    status: runStatusOf(row.status),
    ranAt: row.ranAt.toISOString(),
    storedAt: row.createdAt.toISOString(),
    durationMs: row.durationMs,
    learnerCommit: row.learnerCommit,
    failed: isRecord(row.failed) ? failureOf(row.failed) : null,
})

/** Selects the newest run per caseId from a list ordered newest-first (`ranAt DESC, createdAt DESC`). */
export const latestRunsByCase = (rows: ReadonlyArray<CourseCaseRunEntity>): Array<CaseRun> => {
    const seen = new Set<string>()
    const latest: Array<CaseRun> = []
    for (const row of rows) {
        if (seen.has(row.caseId)) continue
        seen.add(row.caseId)
        latest.push(toCaseRun(row))
    }
    return latest
}
