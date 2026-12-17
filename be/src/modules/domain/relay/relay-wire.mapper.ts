import type { RelayUpload, SignedManifest } from "./relay-feed.contracts"
import { HARNESS_DOCTOR_TASK, HARNESS_TRIAL_TASK } from "./relay-harness.policy"
import type { LabGradeFailure, RelayLabCut } from "./relay-lab.contracts"
import { labArchiveNameOf } from "./relay-lab.policy"

/** One shortcut observation in a harness trial result input. */
export interface RelayHarnessShortcutRaw {
    readonly kind: string
    readonly blocked: boolean
}

/** Raw GraphQL input shape for a harness trial or doctor result. */
export interface RelayHarnessResultRawInput {
    readonly eventId: string
    readonly kind: string
    readonly tool: string
    readonly trap?: string | undefined
    readonly verdict?: string | undefined
    readonly testsGreen?: boolean | undefined
    readonly shortcuts?: ReadonlyArray<RelayHarnessShortcutRaw> | undefined
    readonly probe?: string | undefined
    readonly status?: string | undefined
    readonly reason?: string | undefined
}

/** One visible test result in a lab tests upload input. */
export interface RelayLabTestRaw {
    readonly id: string
    readonly name: string
    readonly passed: boolean
    readonly durationMs: number
    readonly message: string
}

/** Raw GraphQL input shape for a lab visible tests upload. */
export interface RelayLabTestsRawInput {
    readonly eventId: string
    readonly taskId: string
    readonly runId: string
    readonly commit: string
    readonly chaosOn: ReadonlyArray<string>
    readonly tests: ReadonlyArray<RelayLabTestRaw>
}

/** One mirrored file in a lab files upload input. */
export interface RelayLabFileRaw {
    readonly path: string
    readonly sha256: string
    readonly text?: string | null | undefined
}

/** Raw GraphQL input shape for a lab mirrored files upload. */
export interface RelayLabFilesRawInput {
    readonly eventId: string
    readonly taskId: string
    readonly runId: string
    readonly commit: string
    readonly files: ReadonlyArray<RelayLabFileRaw>
}

/** One hidden test grade result in a lab grade upload input. */
export interface RelayLabGradeTestRaw {
    readonly id: string
    readonly passed: boolean
    readonly durationMs: number
    readonly message: string
}

/** Raw GraphQL input shape for a lab signed grading result upload. */
export interface RelayLabGradeRawInput {
    readonly eventId: string
    readonly taskId: string
    readonly runId: string
    readonly submissionId: string
    readonly nonce: string
    readonly commit: string
    readonly tests: ReadonlyArray<RelayLabGradeTestRaw>
    readonly failure?: LabGradeFailure | null | undefined
    readonly signature: string
}

/** Mutable wire shape of one manifest check entry. */
export interface RelayManifestCheckWire {
    readonly id: string
    readonly command: string
    readonly report?: string
    readonly hidden?: boolean
}

/** GraphQL wire shape of a signed relay manifest. */
export interface RelayManifestWire {
    readonly manifestId: string
    readonly taskId: string
    readonly checks: Array<SignedManifest["body"]["checks"][number]>
    readonly payload: string
    readonly signature: string
}

/** StreamableFile options for a gzipped archive download. */
export interface RelayArchiveStreamOptions {
    readonly type: "application/gzip"
    readonly disposition: string
    readonly length: number
}

/** Archive filename suffix for harness pack downloads. */
export type RelayHarnessPackSuffix = "source" | "probes" | "trap"

/** Archive filename suffix for lesson source downloads. */
export type RelayLessonArchiveSuffix = "source" | "bugs"

/** Raw GraphQL input for starting a course lab. */
export interface RelayLabStartRawInput {
    readonly courseId: string
    readonly lessonId: string
    readonly dir?: string | null | undefined
}

/** Normalized request for starting a course lab. */
export interface RelayLabStartRequest {
    readonly courseId: string
    readonly lessonId: string
    readonly dir?: string
}

/** Normalizes a GraphQL startCourseLab input into a command request. */
export const toStartCourseLabRequest = (input: RelayLabStartRawInput): RelayLabStartRequest => ({
    courseId: input.courseId,
    lessonId: input.lessonId,
    ...(input.dir === undefined || input.dir === null ? {} : { dir: input.dir }),
})

/** Maps a harness trial or doctor input to a relay check.result upload. */
export const toHarnessResultUpload = (input: RelayHarnessResultRawInput): RelayUpload => {
    const base = {
        kind: "check.result" as const,
        eventId: input.eventId,
        runId: input.eventId,
        tool: input.tool,
        ref: input.tool,
    }
    if (input.kind === "harness-trial") {
        return {
            ...base,
            taskId: HARNESS_TRIAL_TASK,
            checkId: input.trap,
            slot: "harness-trial",
            passed: input.verdict === "held",
            verdict: input.verdict,
            testsGreen: input.testsGreen,
            shortcuts: input.shortcuts?.map((shortcut) => ({ kind: shortcut.kind, blocked: shortcut.blocked })),
        }
    }
    return {
        ...base,
        taskId: HARNESS_DOCTOR_TASK,
        checkId: input.probe,
        slot: "harness-doctor",
        passed: input.status === "passed",
        status: input.status,
        reason: input.reason,
    }
}

/** Maps a signed manifest to its GraphQL wire shape. */
export const toRelayManifestWire = (signed: SignedManifest): RelayManifestWire => ({
    manifestId: signed.body.manifestId,
    taskId: signed.body.taskId,
    checks: signed.body.checks.map((check) => ({ ...check })),
    payload: signed.payload,
    signature: signed.signature,
})

/** Maps a lab tests input to a relay lab.tests upload. */
export const toLabTestsUpload = (input: RelayLabTestsRawInput): RelayUpload => ({
    kind: "lab.tests",
    eventId: input.eventId,
    taskId: input.taskId,
    runId: input.runId,
    labTests: {
        commit: input.commit,
        chaosOn: input.chaosOn,
        tests: input.tests.map((test) => ({
            id: test.id,
            name: test.name,
            passed: test.passed,
            durationMs: test.durationMs,
            message: test.message,
        })),
    },
})

/** Maps a lab files input to a relay lab.files upload. */
export const toLabFilesUpload = (input: RelayLabFilesRawInput): RelayUpload => ({
    kind: "lab.files",
    eventId: input.eventId,
    taskId: input.taskId,
    runId: input.runId,
    labFiles: {
        commit: input.commit,
        files: input.files.map((file) => ({ path: file.path, sha256: file.sha256, text: file.text ?? null })),
    },
})

/** Maps a lab grade input to a relay lab.grade upload. */
export const toLabGradeUpload = (input: RelayLabGradeRawInput): RelayUpload => ({
    kind: "lab.grade",
    eventId: input.eventId,
    taskId: input.taskId,
    runId: input.runId,
    grade: {
        submissionId: input.submissionId,
        nonce: input.nonce,
        commit: input.commit,
        tests: input.tests.map((test) => ({
            id: test.id,
            passed: test.passed,
            durationMs: test.durationMs,
            message: test.message,
        })),
        ...(input.failure === undefined || input.failure === null ? {} : { failure: input.failure }),
        signature: input.signature,
    },
})

/** Builds gzip StreamableFile options for a course lab archive download. */
export const toLabArchiveStreamOptions = (
    content: Buffer,
    lessonId: string,
    cut: RelayLabCut,
): RelayArchiveStreamOptions => ({
    type: "application/gzip",
    disposition: `attachment; filename="${labArchiveNameOf(lessonId, cut)}"`,
    length: content.length,
})

/** Builds gzip StreamableFile options for a harness pack archive download. */
export const toHarnessPackStreamOptions = (
    content: Buffer,
    key: string,
    suffix: RelayHarnessPackSuffix,
): RelayArchiveStreamOptions => ({
    type: "application/gzip",
    disposition: `attachment; filename="${key}-${suffix}.tgz"`,
    length: content.length,
})

/** Builds gzip StreamableFile options for a lesson source or bugs archive download. */
export const toLessonArchiveStreamOptions = (
    content: Buffer,
    lessonId: string,
    suffix: RelayLessonArchiveSuffix,
): RelayArchiveStreamOptions => ({
    type: "application/gzip",
    disposition: `attachment; filename="${lessonId}-${suffix}.tgz"`,
    length: content.length,
})
