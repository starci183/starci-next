import { Test } from "@nestjs/testing"
import { labSubmissionRow } from "@tests/fixtures/builders/relay-lab.builder"
import type { RelayLabContract } from "./relay-lab.contracts"
import {
    bootMapOf,
    bootViewOf,
    deviceStateOf,
    extractInsertedId,
    filesSnapshotOf,
    logsOf,
    submissionViewOf,
    testsSnapshotOf,
} from "./relay-lab-view.mapper"
import type { RelayDevice } from "./relay.contracts"

const NOW = new Date("2026-11-08T10:00:00.000Z")

const MAPPER: unique symbol = Symbol("spec.relay-lab-view-mapper")
const mapper = {
    bootMapOf,
    bootViewOf,
    deviceStateOf,
    extractInsertedId,
    filesSnapshotOf,
    logsOf,
    submissionViewOf,
    testsSnapshotOf,
}

const build = async (): Promise<typeof mapper> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: MAPPER, useFactory: () => mapper }],
    }).compile()
    return moduleRef.get(MAPPER)
}

const deviceOf = (online: boolean): RelayDevice => ({
    id: "d1",
    name: "laptop",
    platform: "linux",
    pairedAt: NOW.toISOString(),
    lastSeenAt: null,
    online,
})

describe("bootMapOf", () => {
    it("is empty when nothing is stored", async () => {
        const subject = await build()

        expect(subject.bootMapOf(undefined).size).toBe(0)
    })

    it("keeps well-formed stages, defaulting the detail and duration, and drops malformed ones", async () => {
        const subject = await build()

        const map = subject.bootMapOf({
            a: { stage: "clone", status: "done", detail: "ok", durationMs: 12, at: "t1" },
            b: { stage: "seed", status: "running", at: "t2" },
            c: "not a record",
            d: { stage: "teleport", status: "done", at: "t3" },
            e: { stage: "clone", status: "paused", at: "t4" },
            f: { stage: "clone", status: "failed" },
            g: ["clone"],
        })

        expect([...map.keys()]).toEqual(["a", "b"])
        expect(map.get("a")).toEqual({ stage: "clone", status: "done", detail: "ok", durationMs: 12, at: "t1" })
        expect(map.get("b")).toEqual({ stage: "seed", status: "running", detail: "", durationMs: 0, at: "t2" })
    })
})

describe("testsSnapshotOf", () => {
    it("is null without a commit or a tests list", async () => {
        const subject = await build()

        expect(subject.testsSnapshotOf(null)).toBeNull()
        expect(subject.testsSnapshotOf(undefined)).toBeNull()
        expect(subject.testsSnapshotOf({ tests: [] })).toBeNull()
        expect(subject.testsSnapshotOf({ commit: "abc", tests: "x" })).toBeNull()
    })

    it("keeps tests with an id and a verdict, defaulting name, duration and message", async () => {
        const subject = await build()

        expect(
            subject.testsSnapshotOf({
                commit: "abc",
                tests: [
                    { id: "t1", name: "Test 1", passed: true, durationMs: 3, message: "fine" },
                    { id: "t2", passed: false },
                    { id: "t3" },
                    "junk",
                ],
            }),
        ).toEqual({
            commit: "abc",
            tests: [
                { id: "t1", name: "Test 1", passed: true, durationMs: 3, message: "fine" },
                { id: "t2", name: "t2", passed: false, durationMs: 0, message: "" },
            ],
        })
    })
})

describe("filesSnapshotOf", () => {
    it("is null without a commit or a files list", async () => {
        const subject = await build()

        expect(subject.filesSnapshotOf(null)).toBeNull()
        expect(subject.filesSnapshotOf({ commit: 1, files: [] })).toBeNull()
    })

    it("keeps files with a path and a hash, a non-text body becoming null", async () => {
        const subject = await build()

        expect(
            subject.filesSnapshotOf({
                commit: "abc",
                files: [{ path: "a.ts", sha256: "h1", text: "x" }, { path: "b.bin", sha256: "h2" }, { path: "c.ts" }],
            }),
        ).toEqual({
            commit: "abc",
            files: [
                { path: "a.ts", text: "x", sha256: "h1" },
                { path: "b.bin", text: null, sha256: "h2" },
            ],
        })
    })
})

describe("extractInsertedId", () => {
    it("reads the id of the first returned row", async () => {
        const subject = await build()

        expect(subject.extractInsertedId([{ id: "new-id" }])).toBe("new-id")
    })

    it("is null for anything that is not a row list with a string id", async () => {
        const subject = await build()

        expect(subject.extractInsertedId(null)).toBeNull()
        expect(subject.extractInsertedId([])).toBeNull()
        expect(subject.extractInsertedId([{ id: 5 }])).toBeNull()
        expect(subject.extractInsertedId(["id"])).toBeNull()
    })
})

describe("deviceStateOf", () => {
    it("is none, offline or online by the paired devices", async () => {
        const subject = await build()

        expect(subject.deviceStateOf([])).toBe("none")
        expect(subject.deviceStateOf([deviceOf(false)])).toBe("offline")
        expect(subject.deviceStateOf([deviceOf(false), deviceOf(true)])).toBe("online")
    })
})

describe("logsOf and bootViewOf", () => {
    it("gives each contract service its own log lines in reading order", async () => {
        const subject = await build()
        const contract: RelayLabContract = {
            lab: "lab-1",
            branch: "main",
            commit: null,
            dir: ".",
            compose: "docker-compose.yml",
            project: "starci-c-l",
            services: ["api", "db"],
            test: { command: "npm test", scenario: "npm test -- {id}", report: "reports/junit.xml", timeoutMs: 60_000 },
            tests: [],
            files: [],
            chaos: [],
            grading: null,
        }

        const logs = subject.logsOf(contract, [
            { checkId: "api", body: "third" },
            { checkId: "db", body: "db-one" },
            { checkId: "api", body: "first\nsecond" },
            { checkId: "worker", body: "ignored" },
        ])

        expect(logs).toEqual([
            { service: "api", lines: ["first", "second", "third"] },
            { service: "db", lines: ["db-one"] },
        ])
    })

    it("stamps a boot stage with the instant it was reported", async () => {
        const subject = await build()

        expect(
            subject.bootViewOf({ stage: "compose", status: "failed", detail: "port busy", durationMs: 7 }, NOW),
        ).toEqual({
            stage: "compose",
            status: "failed",
            detail: "port busy",
            durationMs: 7,
            at: NOW.toISOString(),
        })
    })
})

describe("submissionViewOf", () => {
    it("shows each hidden test by id and verdict only, with ISO times", async () => {
        const subject = await build()
        const gradedAt = new Date("2026-11-08T10:05:00.000Z")

        expect(
            subject.submissionViewOf(
                labSubmissionRow({
                    gradedAt,
                    tests: [{ id: "h1", passed: true, message: "secret" }, { id: "h2" }, { passed: false }],
                }),
            ),
        ).toEqual({
            id: "s1",
            status: "graded",
            passed: true,
            rejectReason: null,
            commit: "abc",
            tests: [{ id: "h1", passed: true }],
            hintsOpened: 2,
            timeSpentMs: 60_000,
            createdAt: NOW.toISOString(),
            gradedAt: gradedAt.toISOString(),
        })
    })

    it("reads an unknown status as rejected and keeps no tests or grade time when none are stored", async () => {
        const subject = await build()

        const view = subject.submissionViewOf(labSubmissionRow({ status: "exploded" }))

        expect(view).toEqual(expect.objectContaining({ status: "rejected", tests: [], gradedAt: null }))
    })

    it("keeps the known statuses as stored", async () => {
        const subject = await build()

        for (const status of ["queued", "running", "rejected"]) {
            expect(subject.submissionViewOf(labSubmissionRow({ status })).status).toBe(status)
        }
    })

    it("keeps known reject reasons, device failures included, and drops unknown ones", async () => {
        const subject = await build()

        expect(subject.submissionViewOf(labSubmissionRow({ rejectReason: "nonce-mismatch" })).rejectReason).toBe(
            "nonce-mismatch",
        )
        expect(subject.submissionViewOf(labSubmissionRow({ rejectReason: "push-failed" })).rejectReason).toBe(
            "push-failed",
        )
        expect(subject.submissionViewOf(labSubmissionRow({ rejectReason: "lab-not-found" })).rejectReason).toBe(
            "lab-not-found",
        )
        expect(subject.submissionViewOf(labSubmissionRow({ rejectReason: "gremlins" })).rejectReason).toBeNull()
    })
})
