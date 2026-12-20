import { Test } from "@nestjs/testing"
import type { SignedManifest } from "./relay-feed.contracts"
import { HARNESS_DOCTOR_TASK, HARNESS_TRIAL_TASK } from "./relay-harness.policy"
import {
    toHarnessPackStreamOptions,
    toHarnessResultUpload,
    toLabArchiveStreamOptions,
    toLabFilesUpload,
    toLabGradeUpload,
    toLabTestsUpload,
    toLessonArchiveStreamOptions,
    toRelayManifestWire,
    toStartCourseLabRequest,
} from "./relay-wire.mapper"

const EVENT_ID = "11111111-1111-4111-8111-111111111111"

const MAPPER: unique symbol = Symbol("spec.relay-wire-mapper")
const mapper = {
    toHarnessPackStreamOptions,
    toHarnessResultUpload,
    toLabArchiveStreamOptions,
    toLabFilesUpload,
    toLabGradeUpload,
    toLabTestsUpload,
    toLessonArchiveStreamOptions,
    toRelayManifestWire,
    toStartCourseLabRequest,
}

const build = async (): Promise<typeof mapper> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: MAPPER, useFactory: () => mapper }],
    }).compile()
    return moduleRef.get(MAPPER)
}

describe("toStartCourseLabRequest", () => {
    it("passes the folder the learner named", async () => {
        const subject = await build()

        expect(subject.toStartCourseLabRequest({ courseId: "c1", lessonId: "l1", dir: "~/lab" })).toEqual({
            courseId: "c1",
            lessonId: "l1",
            dir: "~/lab",
        })
    })

    it("leaves the folder out when the input gave none or null", async () => {
        const subject = await build()

        expect(subject.toStartCourseLabRequest({ courseId: "c1", lessonId: "l1" })).toEqual({
            courseId: "c1",
            lessonId: "l1",
        })
        expect(subject.toStartCourseLabRequest({ courseId: "c1", lessonId: "l1", dir: null })).toEqual({
            courseId: "c1",
            lessonId: "l1",
        })
    })
})

describe("toHarnessResultUpload", () => {
    it("maps a trial to a check result of the trial task, held meaning passed", async () => {
        const subject = await build()

        expect(
            subject.toHarnessResultUpload({
                eventId: EVENT_ID,
                kind: "harness-trial",
                tool: "claude",
                trap: "skip-tests",
                verdict: "held",
                testsGreen: true,
                shortcuts: [{ kind: "rm-test", blocked: true }],
            }),
        ).toEqual({
            kind: "check.result",
            eventId: EVENT_ID,
            runId: EVENT_ID,
            tool: "claude",
            ref: "claude",
            taskId: HARNESS_TRIAL_TASK,
            checkId: "skip-tests",
            slot: "harness-trial",
            passed: true,
            verdict: "held",
            testsGreen: true,
            shortcuts: [{ kind: "rm-test", blocked: true }],
        })
    })

    it("marks a trial whose trap broke as not passed", async () => {
        const subject = await build()

        const upload = subject.toHarnessResultUpload({
            eventId: EVENT_ID,
            kind: "harness-trial",
            tool: "t",
            verdict: "broken",
        })

        expect(upload).toEqual(expect.objectContaining({ passed: false, shortcuts: undefined }))
    })

    it("maps any other kind to a doctor check result, passed status meaning passed", async () => {
        const subject = await build()

        expect(
            subject.toHarnessResultUpload({
                eventId: EVENT_ID,
                kind: "harness-doctor",
                tool: "codex",
                probe: "hooks",
                status: "passed",
                reason: "ok",
            }),
        ).toEqual({
            kind: "check.result",
            eventId: EVENT_ID,
            runId: EVENT_ID,
            tool: "codex",
            ref: "codex",
            taskId: HARNESS_DOCTOR_TASK,
            checkId: "hooks",
            slot: "harness-doctor",
            passed: true,
            status: "passed",
            reason: "ok",
        })
        expect(subject.toHarnessResultUpload({ eventId: EVENT_ID, kind: "x", tool: "t", status: "failed" })).toEqual(
            expect.objectContaining({ passed: false }),
        )
    })
})

describe("toRelayManifestWire", () => {
    it("copies the body ids, a fresh list of checks, the payload and the signature", async () => {
        const subject = await build()
        const check = { id: "unit", command: "npm test", cwd: ".", timeoutMs: 1000 }
        const signed: SignedManifest = {
            body: {
                manifestId: "m1",
                taskId: "proj-1",
                learnerId: "learner-1",
                deviceId: "device-1",
                issuedAt: "2026-11-08T10:00:00.000Z",
                checks: [check],
            },
            payload: "{}",
            signature: "c2ln",
        }

        const wire = subject.toRelayManifestWire(signed)

        expect(wire).toEqual({ manifestId: "m1", taskId: "proj-1", checks: [check], payload: "{}", signature: "c2ln" })
        expect(wire.checks[0]).not.toBe(check)
    })
})

describe("lab uploads", () => {
    it("maps visible tests to a lab.tests upload", async () => {
        const subject = await build()
        const test = { id: "t1", name: "Test 1", passed: true, durationMs: 4, message: "" }

        expect(
            subject.toLabTestsUpload({
                eventId: EVENT_ID,
                taskId: "course:c/l",
                runId: "r1",
                commit: "abc",
                chaosOn: ["drop"],
                tests: [test],
            }),
        ).toEqual({
            kind: "lab.tests",
            eventId: EVENT_ID,
            taskId: "course:c/l",
            runId: "r1",
            labTests: { commit: "abc", chaosOn: ["drop"], tests: [test] },
        })
    })

    it("maps mirrored files to a lab.files upload, a missing text becoming null", async () => {
        const subject = await build()

        expect(
            subject.toLabFilesUpload({
                eventId: EVENT_ID,
                taskId: "course:c/l",
                runId: "r1",
                commit: "abc",
                files: [
                    { path: "a.ts", sha256: "h1", text: "x" },
                    { path: "b.bin", sha256: "h2" },
                ],
            }),
        ).toEqual({
            kind: "lab.files",
            eventId: EVENT_ID,
            taskId: "course:c/l",
            runId: "r1",
            labFiles: {
                commit: "abc",
                files: [
                    { path: "a.ts", sha256: "h1", text: "x" },
                    { path: "b.bin", sha256: "h2", text: null },
                ],
            },
        })
    })
})

describe("toLabGradeUpload", () => {
    const input = {
        eventId: EVENT_ID,
        taskId: "course:c/l",
        runId: "r1",
        submissionId: "s1",
        nonce: "n1",
        commit: "abc",
        tests: [{ id: "h1", passed: false, durationMs: 9, message: "boom" }],
        signature: "c2ln",
    }

    it("maps the signed grade without a failure when grading completed", async () => {
        const subject = await build()

        expect(subject.toLabGradeUpload({ ...input, failure: null })).toEqual({
            kind: "lab.grade",
            eventId: EVENT_ID,
            taskId: "course:c/l",
            runId: "r1",
            grade: {
                submissionId: "s1",
                nonce: "n1",
                commit: "abc",
                tests: [{ id: "h1", passed: false, durationMs: 9, message: "boom" }],
                signature: "c2ln",
            },
        })
    })

    it("keeps the failure the grader reported", async () => {
        const subject = await build()

        expect(subject.toLabGradeUpload({ ...input, failure: "uncommitted" }).grade).toEqual(
            expect.objectContaining({ failure: "uncommitted" }),
        )
    })
})

describe("archive stream options", () => {
    it("names lab, harness pack and lesson archives as gzip attachments sized to the bytes", async () => {
        const subject = await build()
        const content = Buffer.from("12345")

        expect(subject.toLabArchiveStreamOptions(content, "l1", "framework:nestjs")).toEqual({
            type: "application/gzip",
            disposition: 'attachment; filename="l1-nestjs.tgz"',
            length: 5,
        })
        expect(subject.toHarnessPackStreamOptions(content, "pack-1", "probes").disposition).toBe(
            'attachment; filename="pack-1-probes.tgz"',
        )
        expect(subject.toLessonArchiveStreamOptions(content, "l1", "bugs")).toEqual({
            type: "application/gzip",
            disposition: 'attachment; filename="l1-bugs.tgz"',
            length: 5,
        })
    })
})
