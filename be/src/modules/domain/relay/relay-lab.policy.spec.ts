import { createHash, generateKeyPairSync, sign } from "node:crypto"
import { Test } from "@nestjs/testing"
import type { RelayUpload } from "./relay-feed.contracts"
import type { RelayLabContract, RelayLabGradeFacts } from "./relay-lab.contracts"
import {
    canonicalJson,
    chaosOnOf,
    cutNeedsSolved,
    deviceKeyValid,
    gradePayloadOf,
    gradeSectionOf,
    gradeSignatureValid,
    gradeVerdictOf,
    hiddenFilesValid,
    labArchiveNameOf,
    labArchiveOf,
    labDirValid,
    labIdsOfTask,
    labPhaseOf,
    labProjectOf,
    labSectionOf,
    labSourceOf,
    labTaskIdOf,
    labUploadValid,
    logTailOf,
    mergedLabFilesOf,
    nonceOf,
    normalizedPairCode,
    pairCodeOf,
    seedOrderOf,
} from "./relay-lab.policy"

const POLICY: unique symbol = Symbol("spec.relay-lab-policy")
const policy = {
    canonicalJson,
    chaosOnOf,
    cutNeedsSolved,
    deviceKeyValid,
    gradePayloadOf,
    gradeSectionOf,
    gradeSignatureValid,
    gradeVerdictOf,
    hiddenFilesValid,
    labArchiveNameOf,
    labArchiveOf,
    labDirValid,
    labIdsOfTask,
    labPhaseOf,
    labProjectOf,
    labSectionOf,
    labSourceOf,
    labTaskIdOf,
    labUploadValid,
    logTailOf,
    mergedLabFilesOf,
    nonceOf,
    normalizedPairCode,
    pairCodeOf,
    seedOrderOf,
}

const build = async (): Promise<typeof policy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    return moduleRef.get(POLICY)
}

const CONTRACT: RelayLabContract = {
    lab: "lab-1",
    branch: "main",
    commit: null,
    dir: ".",
    compose: "docker-compose.yml",
    project: "starci-c-l",
    services: ["api"],
    test: { command: "npm test", scenario: "npm test -- {id}", report: "reports/junit.xml", timeoutMs: 60_000 },
    tests: [{ id: "t1", name: { vi: "Test 1", en: "Test 1" } }],
    files: ["src/app.ts"],
    chaos: [
        { id: "drop", label: { vi: "Drop", en: "Drop" }, on: "echo on", off: "echo off" },
        { id: "delay", label: { vi: "Delay", en: "Delay" }, on: "echo on", off: "echo off" },
    ],
    grading: { command: "npm run grade", into: "tests/hidden", scenarios: [] },
}

describe("relay lab ids, archive and manifest helpers", () => {
    it("formats task ids, project names, archive names and validates learner directories", async () => {
        const subject = await build()
        expect(subject.labTaskIdOf("course-1", "lesson-1")).toBe("course:course-1/lesson-1")
        expect(subject.labIdsOfTask("course:course-1/lesson-1")).toEqual({ courseId: "course-1", lessonId: "lesson-1" })
        expect(subject.labIdsOfTask("lesson:outbox")).toBeNull()
        expect(subject.labProjectOf("course-1", "lesson-1")).toBe("starci-course-1-lesson-1")
        expect(subject.labArchiveNameOf("lesson-1", "bugs")).toBe("lesson-1-bugs.tgz")
        expect(subject.labArchiveNameOf("lesson-1", "framework:nestjs")).toBe("lesson-1-nestjs.tgz")
        expect(subject.cutNeedsSolved("bugs")).toBe(false)
        expect(subject.cutNeedsSolved("solution")).toBe(true)
        expect(subject.labDirValid("~/starci/c/l")).toBe(true)
        expect(subject.labDirValid("bad\ndir")).toBe(false)
    })

    it("builds deterministic tarballs and lab manifest sections", async () => {
        const subject = await build()
        const files = [
            { path: "b.ts", text: "export const b = 2\n" },
            { path: "a.ts", text: "export const a = 1\n" },
        ]
        const first = subject.labArchiveOf(CONTRACT, files)
        const second = subject.labArchiveOf(CONTRACT, [...files].reverse())
        expect(first).not.toBeNull()
        expect(first?.sha256).toBe(second?.sha256)
        expect(subject.labArchiveOf(CONTRACT, [{ path: "hidden/secret.ts", text: "x" }])).toBeNull()
        if (first === null) return
        const source = subject.labSourceOf({ courseId: "c", lessonId: "l" }, "bugs", first)
        const section = subject.labSectionOf({ courseId: "c", lessonId: "l" }, CONTRACT, { source }, "boot", ["drop"])
        expect(section.source.url).toBe("/api/relay/courses/c/l/bugs.tgz")
        expect(subject.chaosOnOf(CONTRACT, ["delay", "drop"])).toEqual(["drop", "delay"])
        expect(subject.chaosOnOf(CONTRACT, ["unknown"])).toBeNull()
    })
})

describe("relay lab grading and cryptographic checks", () => {
    it("verifies device keys, hidden files, canonical json and signed grading verdicts", async () => {
        const subject = await build()
        const { publicKey, privateKey } = generateKeyPairSync("ed25519")
        const spki = publicKey.export({ type: "spki", format: "der" }).toString("base64")
        expect(subject.deviceKeyValid(spki)).toBe(true)
        expect(subject.deviceKeyValid("not-a-key")).toBe(false)

        const text = "export const h = 1\n"
        const sha = createHash("sha256").update(text, "utf8").digest("hex")
        expect(subject.hiddenFilesValid([{ path: "tests/hidden/a.spec.ts", text, sha256: sha }], CONTRACT.grading)).toBe(
            true,
        )
        expect(subject.canonicalJson({ b: 1, a: 2 })).toBe('{"a":2,"b":1}')

        const nonce = subject.nonceOf()
        const unsigned: RelayLabGradeFacts = {
            submissionId: "11111111-1111-4111-8111-111111111111",
            nonce,
            commit: "a".repeat(40),
            tests: [{ id: "h1", passed: true, durationMs: 10, message: "" }],
            signature: "",
        }
        const signature = sign(null, Buffer.from(subject.gradePayloadOf(unsigned), "utf8"), privateKey).toString("base64")
        const signedFacts: RelayLabGradeFacts = { ...unsigned, signature }
        expect(subject.gradeSignatureValid(spki, signedFacts)).toBe(true)
        expect(
            subject.gradeVerdictOf({
                facts: signedFacts,
                submission: { learnerId: "learner-1", nonce, status: "running" },
                deviceLearnerId: "learner-1",
                deviceKey: spki,
                hiddenIds: ["h1"],
            }),
        ).toEqual({ kind: "accepted", passed: true })
        expect(subject.seedOrderOf(["a", "b", "c"])).toHaveLength(3)
    })
})

describe("relay lab pairing codes, state helpers and uploads", () => {
    it("normalizes pair codes, merges files, tails logs and validates lab uploads", async () => {
        const subject = await build()
        expect(subject.pairCodeOf()).toMatch(/^\d{6}$/u)
        expect(subject.normalizedPairCode("123-456")).toBe("123456")
        expect(subject.normalizedPairCode("12345")).toBeNull()
        expect(subject.labPhaseOf([])).toBe("setup")
        expect(subject.labPhaseOf([{ stage: "first-run", status: "done" }])).toBe("ready")
        expect(
            subject
                .mergedLabFilesOf(
                    [{ path: "a.ts", text: "1", sha256: "a".repeat(64) }],
                    [{ path: "b.ts", text: "2", sha256: "b".repeat(64) }],
                )
                .map((file) => file.path),
        ).toEqual(["a.ts", "b.ts"])
        expect(subject.logTailOf(["l1\nl2", "l3"], 2)).toEqual(["l2", "l3"])

        const bootUpload: RelayUpload = {
            eventId: "11111111-1111-4111-8111-111111111111",
            kind: "lab.boot",
            taskId: "course:c/l",
            runId: "r1",
            boot: { stage: "machine", status: "running", detail: "ok", durationMs: 10 },
        }
        expect(subject.labUploadValid(bootUpload)).toBe(true)
    })
})
