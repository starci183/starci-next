import type { RelayUpload, SignedManifest } from "./relay-feed.contracts"
import { HARNESS_DOCTOR_TASK, HARNESS_TRIAL_TASK } from "./relay-harness.policy"
import type { LabGradeFailure, RelayLabCut } from "./relay-lab.contracts"
import { labArchiveNameOf } from "./relay-lab.policy"

/** One shortcut observation in a harness trial result input. */
export interface RelayHarnessShortcutRaw {
    /** Label of the shortcut the trial observed, mapped one-to-one onto the uploaded shortcuts. */
    readonly kind: string
    /** True when the harness stopped the shortcut from taking effect. */
    readonly blocked: boolean
}

/** Raw GraphQL input shape for a harness trial or doctor result. */
export interface RelayHarnessResultRawInput {
    /** Event id, sent both as the upload event id and as the run id. */
    readonly eventId: string
    /** Result kind; "harness-trial" maps to a trial upload and any other value to a doctor upload. */
    readonly kind: string
    /** Tool under test, copied to the upload's tool and ref fields. */
    readonly tool: string
    /** Trap id of a trial, used as the check id of the uploaded result. */
    readonly trap?: string | undefined
    /** Trial verdict; "held" marks the trap as passed. */
    readonly verdict?: string | undefined
    /** Whether the trial's tests were all green, copied to the upload. */
    readonly testsGreen?: boolean | undefined
    /** Shortcut observations recorded during the trial, copied to the upload. */
    readonly shortcuts?: ReadonlyArray<RelayHarnessShortcutRaw> | undefined
    /** Probe id of a doctor result, used as the check id of the uploaded result. */
    readonly probe?: string | undefined
    /** Doctor status; "passed" marks the check as passed. */
    readonly status?: string | undefined
    /** Optional explanation of the doctor status. */
    readonly reason?: string | undefined
}

/** One visible test result in a lab tests upload input. */
export interface RelayLabTestRaw {
    /** Stable id of the visible test within its lab run. */
    readonly id: string
    /** Display name of the visible test. */
    readonly name: string
    /** True when the visible test passed in the lab run. */
    readonly passed: boolean
    /** Time the visible test took, in milliseconds. */
    readonly durationMs: number
    /** Output message the test produced, such as a failure reason. */
    readonly message: string
}

/** Raw GraphQL input shape for a lab visible tests upload. */
export interface RelayLabTestsRawInput {
    /** Event id of this upload, sent as the relay event identifier. */
    readonly eventId: string
    /** Task the lab tests belong to, sent as the upload's task id. */
    readonly taskId: string
    /** Id of the lab run that produced these test results. */
    readonly runId: string
    /** Git commit the tests ran against, sent in the lab tests payload. */
    readonly commit: string
    /** Ids of the chaos faults that were active during the run. */
    readonly chaosOn: ReadonlyArray<string>
    /** Visible test results of the run, mapped one-to-one onto the upload. */
    readonly tests: ReadonlyArray<RelayLabTestRaw>
}

/** One mirrored file in a lab files upload input. */
export interface RelayLabFileRaw {
    /** Path of the mirrored file inside the lab project. */
    readonly path: string
    /** SHA-256 digest of the file contents, sent so the relay can verify them. */
    readonly sha256: string
    /** Optional file text; null or absent when only the digest is mirrored. */
    readonly text?: string | null | undefined
}

/** Raw GraphQL input shape for a lab mirrored files upload. */
export interface RelayLabFilesRawInput {
    /** Event id of this upload, sent as the relay event identifier. */
    readonly eventId: string
    /** Task the mirrored files belong to. */
    readonly taskId: string
    /** Id of the lab run the files were captured from. */
    readonly runId: string
    /** Git commit the mirrored files were taken from. */
    readonly commit: string
    /** Mirrored files of the run, each with its path, digest and optional text. */
    readonly files: ReadonlyArray<RelayLabFileRaw>
}

/** One hidden test grade result in a lab grade upload input. */
export interface RelayLabGradeTestRaw {
    /** Id of the hidden test that was graded. */
    readonly id: string
    /** True when the hidden test passed the grader. */
    readonly passed: boolean
    /** Time the hidden test took, in milliseconds. */
    readonly durationMs: number
    /** Output message the grader produced for the hidden test. */
    readonly message: string
}

/** Raw GraphQL input shape for a lab signed grading result upload. */
export interface RelayLabGradeRawInput {
    /** Event id of this upload, sent as the relay event identifier. */
    readonly eventId: string
    /** Task the graded submission belongs to. */
    readonly taskId: string
    /** Id of the lab run that was graded. */
    readonly runId: string
    /** Id of the learner submission being graded. */
    readonly submissionId: string
    /** One-time nonce tying this grade to the submission, which must match the submitted nonce. */
    readonly nonce: string
    /** Git commit that was graded. */
    readonly commit: string
    /** Hidden test results from grading, mapped one-to-one onto the upload. */
    readonly tests: ReadonlyArray<RelayLabGradeTestRaw>
    /** Grader failure details when grading did not complete; null or absent otherwise. */
    readonly failure?: LabGradeFailure | null | undefined
    /** Base64 signature over the grade payload, verified by the relay before the grade is accepted. */
    readonly signature: string
}

/** Mutable wire shape of one manifest check entry. */
export interface RelayManifestCheckWire {
    /** Id of the check, used as the key of this entry in the manifest. */
    readonly id: string
    /** Shell command the check runs. */
    readonly command: string
    /** Optional JUnit report path the check writes. */
    readonly report?: string
    /** When true, the check is hidden from the learner. */
    readonly hidden?: boolean
}

/** GraphQL wire shape of a signed relay manifest. */
export interface RelayManifestWire {
    /** Id of the signed manifest, taken from its body. */
    readonly manifestId: string
    /** Task the manifest belongs to. */
    readonly taskId: string
    /** Check entries copied from the signed manifest body. */
    readonly checks: Array<SignedManifest["body"]["checks"][number]>
    /** Serialized manifest payload that the signature covers. */
    readonly payload: string
    /** Base64 signature over the payload, verifiable with the relay public key. */
    readonly signature: string
}

/** StreamableFile options for a gzipped archive download. */
export interface RelayArchiveStreamOptions {
    /** Media type of the archive, always gzip. */
    readonly type: "application/gzip"
    /** Content-Disposition value naming the downloaded file. */
    readonly disposition: string
    /** Size of the archive in bytes, sent as the content length. */
    readonly length: number
}

/** Archive filename suffix for harness pack downloads. */
export type RelayHarnessPackSuffix = "source" | "probes" | "trap"

/** Archive filename suffix for lesson source downloads. */
export type RelayLessonArchiveSuffix = "source" | "bugs"

/** Raw GraphQL input for starting a course lab. */
export interface RelayLabStartRawInput {
    /** Id of the course that contains the lab. */
    readonly courseId: string
    /** Id of the lesson the lab is started for. */
    readonly lessonId: string
    /** Optional lab folder; null or absent means no folder is passed and the default is used. */
    readonly dir?: string | null | undefined
}

/** Normalized request for starting a course lab. */
export interface RelayLabStartRequest {
    /** Id of the course that contains the lab, passed to the start command. */
    readonly courseId: string
    /** Id of the lesson the lab is started for, passed to the start command. */
    readonly lessonId: string
    /** Optional lab folder, present only when the input gave one. */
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
    content: Uint8Array,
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
