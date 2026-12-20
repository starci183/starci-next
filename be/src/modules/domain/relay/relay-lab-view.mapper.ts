import type { RelayDevice } from "./relay.contracts"
import type { RelayLabSubmissionEntity } from "./persistence/entities/relay-lab-submission.entity"
import {
    LAB_BOOT_STAGES,
    LAB_GRADE_FAILURES,
    type CourseLabBootView,
    type CourseLabLogView,
    type CourseLabSubmissionView,
    type LabBootStage,
    type LabBootStatus,
    type LabGradeRejection,
    type LabSubmissionStatus,
    type RelayLabBootFacts,
    type RelayLabContract,
    type RelayLabFileFact,
    type RelayLabTestFact,
} from "./relay-lab.contracts"
import { logTailOf } from "./relay-lab.policy"

/** Parsed visible tests snapshot stored in `relay_lab_states.tests`. */
export interface LabTestsSnapshot {
    /** Commit the visible tests were read at, from the stored snapshot. */
    readonly commit: string
    /** Visible test results the learner's lab reported at that commit. */
    readonly tests: ReadonlyArray<RelayLabTestFact>
}

/** Parsed mirrored files snapshot stored in `relay_lab_states.files`. */
export interface LabFilesSnapshot {
    /** Commit the mirrored files were read at, from the stored snapshot. */
    readonly commit: string
    /** Mirrored lab files, each with its path, hash and text (null when the file is not stored as text). */
    readonly files: ReadonlyArray<RelayLabFileFact>
}

/** One log chunk row. */
export interface LabLogRow {
    /** Service the log chunk belongs to, matching a service name of the lab contract. */
    readonly checkId: string
    /** Text of one log chunk; the newest chunks come first in the query rows. */
    readonly body: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value)

const toBootStage = (value: unknown): LabBootStage | null =>
    LAB_BOOT_STAGES.find((stage) => stage === value) ?? null

const toBootStatus = (value: unknown): LabBootStatus | null => {
    if (value === "running" || value === "done" || value === "failed") return value
    return null
}

/** Parses stored boot stages map from `relay_lab_states.boot`. */
export const bootMapOf = (raw: Record<string, unknown> | undefined): ReadonlyMap<string, CourseLabBootView> => {
    const out = new Map<string, CourseLabBootView>()
    if (raw === undefined) return out
    for (const [key, value] of Object.entries(raw)) {
        if (!isRecord(value)) continue
        const stage = toBootStage(value["stage"])
        const status = toBootStatus(value["status"])
        if (stage === null || status === null || typeof value["at"] !== "string") continue
        out.set(key, {
            stage,
            status,
            detail: typeof value["detail"] === "string" ? value["detail"] : "",
            durationMs: typeof value["durationMs"] === "number" ? value["durationMs"] : 0,
            at: value["at"],
        })
    }
    return out
}

/** Parses stored visible test results snapshot from `relay_lab_states.tests`. */
export const testsSnapshotOf = (raw: Record<string, unknown> | null | undefined): LabTestsSnapshot | null => {
    if (!isRecord(raw) || typeof raw["commit"] !== "string" || !Array.isArray(raw["tests"])) return null
    const tests: Array<RelayLabTestFact> = []
    for (const item of raw["tests"]) {
        if (isRecord(item) && typeof item["id"] === "string" && typeof item["passed"] === "boolean") {
            tests.push({
                id: item["id"],
                name: typeof item["name"] === "string" ? item["name"] : item["id"],
                passed: item["passed"],
                durationMs: typeof item["durationMs"] === "number" ? item["durationMs"] : 0,
                message: typeof item["message"] === "string" ? item["message"] : "",
            })
        }
    }
    return { commit: raw["commit"], tests }
}

/** Parses stored mirrored files snapshot from `relay_lab_states.files`. */
export const filesSnapshotOf = (raw: Record<string, unknown> | null | undefined): LabFilesSnapshot | null => {
    if (!isRecord(raw) || typeof raw["commit"] !== "string" || !Array.isArray(raw["files"])) return null
    const files: Array<RelayLabFileFact> = []
    for (const item of raw["files"]) {
        if (isRecord(item) && typeof item["path"] === "string" && typeof item["sha256"] === "string") {
            files.push({
                path: item["path"],
                text: typeof item["text"] === "string" ? item["text"] : null,
                sha256: item["sha256"],
            })
        }
    }
    return { commit: raw["commit"], files }
}

const submissionStatusOf = (status: string): LabSubmissionStatus => {
    if (status === "queued" || status === "running" || status === "graded" || status === "rejected") return status
    return "rejected"
}

const rejectReasonOf = (reason: string | null): LabGradeRejection | null => {
    if (reason === null) return null
    const failure = LAB_GRADE_FAILURES.find((item) => item === reason)
    if (failure !== undefined) return failure
    if (
        reason === "not-running" ||
        reason === "nonce-mismatch" ||
        reason === "commit-invalid" ||
        reason === "device-key-missing" ||
        reason === "signature-invalid" ||
        reason === "tests-mismatch" ||
        reason === "timed-out" ||
        reason === "push-failed"
    )
        return reason
    return null
}

/** Extracts an inserted UUID id from TypeORM `returning(["id"])` raw rows. */
export const extractInsertedId = (raw: unknown): string | null => {
    if (!Array.isArray(raw) || raw.length === 0) return null
    const first: unknown = raw[0]
    if (!isRecord(first) || typeof first["id"] !== "string") return null
    return first["id"]
}

/** The device state of the lab: none paired, paired but none online, or one online. */
export const deviceStateOf = (devices: ReadonlyArray<RelayDevice>): "none" | "offline" | "online" => {
    if (devices.length === 0) return "none"
    return devices.some((device) => device.online) ? "online" : "offline"
}

/** The log tails of the contract's services: the chunks come newest first, so each service's are reversed into reading order. */
export const logsOf = (contract: RelayLabContract, rows: ReadonlyArray<LabLogRow>): ReadonlyArray<CourseLabLogView> =>
    contract.services.map((service) => ({
        service,
        lines: logTailOf(
            rows
                .filter((row) => row.checkId === service)
                .map((row) => row.body)
                .reverse(),
        ),
    }))

/** One boot stage as stored: the facts with the instant they were reported. */
export const bootViewOf = (boot: RelayLabBootFacts, now: Date): CourseLabBootView => ({
    stage: boot.stage,
    status: boot.status,
    detail: boot.detail,
    durationMs: boot.durationMs,
    at: now.toISOString(),
})

/** The newest submission as the web reads it: the verdict of each hidden test by id only, nothing the test says. */
export const submissionViewOf = (row: RelayLabSubmissionEntity): CourseLabSubmissionView => ({
    id: row.id,
    status: submissionStatusOf(row.status),
    passed: row.passed,
    rejectReason: rejectReasonOf(row.rejectReason),
    commit: row.commitSha,
    tests: (row.tests ?? []).flatMap((test) =>
        typeof test["id"] === "string" && typeof test["passed"] === "boolean"
            ? [{ id: test["id"], passed: test["passed"] }]
            : [],
    ),
    hintsOpened: row.hintsOpened,
    timeSpentMs: row.timeSpentMs,
    createdAt: row.createdAt.toISOString(),
    gradedAt: row.gradedAt?.toISOString() ?? null,
})
