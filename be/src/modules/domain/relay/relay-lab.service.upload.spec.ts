import { createHash, generateKeyPairSync, sign } from "node:crypto"
import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { labSubmissionRow } from "@tests/fixtures/builders/relay-lab.builder"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { REALTIME_HUB, type RealtimeHub } from "@modules/platform/realtime"
import { RelayErrorCode } from "./errors/relay.error"
import { RelayDeviceEntity } from "./persistence/entities/relay-device.entity"
import { RelayLabStateEntity } from "./persistence/entities/relay-lab-state.entity"
import { RelayLabSubmissionEntity } from "./persistence/entities/relay-lab-submission.entity"
import { RelayDeviceService } from "./relay-device.service"
import { RELAY_ENTITLEMENT, type RelayEntitlementPort } from "./relay-entitlement.port"
import type { RelayUpload, SignedManifest } from "./relay-feed.contracts"
import { RelayFeedService } from "./relay-feed.service"
import { RELAY_LAB_CASES, type RelayLabCasesPort } from "./relay-lab-cases.port"
import { RELAY_LAB_CONTRACT, type RelayLabContractPort } from "./relay-lab-contract.port"
import type { ManifestLab, RelayLabContract, RelayLabGradeFacts } from "./relay-lab.contracts"
import { gradePayloadOf } from "./relay-lab.policy"
import { RelayLabService } from "./relay-lab.service"
import type { RelayDevice } from "./relay.contracts"

const NOW = "2026-11-17T00:00:00.000Z"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'
const DEVICE = { learnerId: "learner-1", deviceId: "dev-1" }
const TASK = "course:c1/l1"
const EVENT_ID = "11111111-1111-4111-8111-111111111111"
const SUBMISSION_ID = "22222222-2222-4222-8222-222222222222"
const NONCE = "c".repeat(64)
const HIDDEN_TEXT = "test('h1', () => {})\n"
const KEYS = generateKeyPairSync("ed25519")
const SPKI = KEYS.publicKey.export({ type: "spki", format: "der" }).toString("base64")

const CONTRACT: RelayLabContract = {
    lab: "lab-1",
    branch: "main",
    commit: null,
    dir: ".",
    compose: "docker-compose.yml",
    project: "starci-c-l",
    services: ["api"],
    test: { command: "npm test", scenario: "npm test -- {id}", report: "reports/junit.xml", timeoutMs: 60_000 },
    tests: [
        { id: "t1", name: { vi: "Test 1", en: "Test 1" } },
        { id: "t2", name: { vi: "Test 2", en: "Test 2" } },
    ],
    files: ["src/app.ts"],
    frameworks: ["nestjs"],
    chaos: [{ id: "drop", label: { vi: "Drop", en: "Drop" }, on: "echo on", off: "echo off" }],
    grading: {
        command: "npm run grade",
        into: "tests/hidden",
        scenarios: ["h1"],
        matrix: { steps: ["s1"], faults: ["f1"] },
    },
}

const ONLINE: RelayDevice = {
    id: "dev-1",
    name: "Laptop",
    platform: "linux",
    pairedAt: NOW,
    lastSeenAt: NOW,
    online: true,
}

const stateRow = (): RelayLabStateEntity =>
    Object.assign(new RelayLabStateEntity(), {
        learnerId: "learner-1",
        courseId: "c1",
        lessonId: "l1",
        deviceId: "dev-1",
        boot: { "first-run": { stage: "first-run", status: "done", detail: "", durationMs: 5, at: NOW } },
        tests: {
            commit: "a".repeat(40),
            tests: [{ id: "t1", name: "Test 1", passed: false, durationMs: 3, message: "boom" }],
        },
        files: { commit: "a".repeat(40), files: [{ path: "src/app.ts", sha256: "d".repeat(64), text: "old" }] },
        chaosOn: ["drop"],
        lastSyncedAt: new Date(NOW),
        updatedAt: new Date(NOW),
    })

const DEVICE_ROW = Object.assign(new RelayDeviceEntity(), { deviceId: "dev-1", status: "active", publicKey: SPKI })

const signedOf = (lab: ManifestLab): SignedManifest => ({
    body: { manifestId: "m1", taskId: TASK, learnerId: "learner-1", deviceId: "dev-1", issuedAt: NOW, checks: [], lab },
    payload: "{}",
    signature: "c2ln",
})

interface Rows {
    readonly state?: RelayLabStateEntity | null
    readonly device?: RelayDeviceEntity | null
    readonly solved?: number
}

const build = async (rows: Rows = {}) => {
    const em = mockEntityManager({
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
    })
    em.findOne.mockImplementation((entity: unknown) => {
        if (entity === RelayLabStateEntity) return Promise.resolve(rows.state ?? null)
        if (entity === RelayDeviceEntity) return Promise.resolve(rows.device ?? null)
        return Promise.resolve(null)
    })
    em.count.mockResolvedValue(rows.solved ?? 0)
    em.update.mockResolvedValue({ raw: [], affected: 1, generatedMaps: [] })
    em.save.mockResolvedValue(new RelayLabStateEntity())
    const tx = fakeTransaction(em)
    const hub = mock<RealtimeHub>({ publish: jest.fn().mockResolvedValue(undefined) })
    const entitlement = mock<RelayEntitlementPort>({ getHasActiveEntitlement: jest.fn().mockResolvedValue(true) })
    const devices = mock<RelayDeviceService>({ devices: jest.fn().mockResolvedValue([ONLINE]) })
    const feed = mock<RelayFeedService>({
        labManifest: jest.fn((_device: unknown, lab: ManifestLab) => Promise.resolve(signedOf(lab))),
    })
    const contracts = mock<RelayLabContractPort>({
        getContract: jest.fn().mockResolvedValue(CONTRACT),
        getLabFiles: jest.fn().mockResolvedValue([{ path: "src/app.ts", text: "export {}\n" }]),
        getIsFreeLesson: jest.fn().mockResolvedValue(false),
        getHiddenTestIds: jest.fn().mockResolvedValue(["h1"]),
        getHiddenFiles: jest.fn().mockResolvedValue([
            {
                path: "tests/hidden/h1.spec.ts",
                text: HIDDEN_TEXT,
                sha256: createHash("sha256").update(HIDDEN_TEXT).digest("hex"),
            },
        ]),
    })
    const cases = mock<RelayLabCasesPort>({ allGreen: jest.fn().mockResolvedValue(true) })
    const moduleRef = await Test.createTestingModule({
        providers: [
            RelayLabService,
            { provide: CAREER_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: REALTIME_HUB, useValue: hub },
            { provide: RELAY_ENTITLEMENT, useValue: entitlement },
            { provide: RelayDeviceService, useValue: devices },
            { provide: RelayFeedService, useValue: feed },
            { provide: RELAY_LAB_CONTRACT, useValue: contracts },
            { provide: RELAY_LAB_CASES, useValue: cases },
        ],
    }).compile()
    return { service: moduleRef.get(RelayLabService), em, tx, hub, entitlement, devices, feed, contracts, cases }
}

const labUpload = (facts: Partial<RelayUpload>): RelayUpload => ({
    eventId: EVENT_ID,
    kind: "lab.boot",
    taskId: TASK,
    runId: "run-1",
    ...facts,
})

describe("RelayLabService upload of lab state", () => {
    it("stores a boot stage once, merging it into the held stages, and acknowledges it", async () => {
        const { service, em, hub } = await build({ state: stateRow() })
        queueQueryBuilders(em, [{ execute: { raw: [{ event_id: EVENT_ID }] } }])

        await expect(
            service.upload(DEVICE, labUpload({ boot: { stage: "seed", status: "done", detail: "ok", durationMs: 4 } })),
        ).resolves.toEqual({ eventId: EVENT_ID, accepted: true })

        expect(em.save).toHaveBeenCalledWith(
            RelayLabStateEntity,
            expect.objectContaining({
                chaosOn: ["drop"],
                boot: {
                    "first-run": { stage: "first-run", status: "done", detail: "", durationMs: 5, at: NOW },
                    seed: { stage: "seed", status: "done", detail: "ok", durationMs: 4, at: NOW },
                },
            }),
        )
        expect(hub.publish).toHaveBeenCalledWith(
            { name: "relay:learner-1:dev-1" },
            { id: `ack:${EVENT_ID}`, type: "ack", eventId: EVENT_ID },
        )
    })

    it("acknowledges a resend without applying it again", async () => {
        const { service, em, hub } = await build({ state: stateRow() })
        queueQueryBuilders(em, [{ execute: { raw: [] } }])

        await service.upload(
            DEVICE,
            labUpload({ boot: { stage: "machine", status: "running", detail: "", durationMs: 0 } }),
        )

        expect(em.save).not.toHaveBeenCalled()
        expect(hub.publish).toHaveBeenCalledTimes(1)
    })
})

describe("RelayLabService upload of test runs and files", () => {
    it("keeps only the contract's tests and chaos of a test run", async () => {
        const { service, em } = await build()
        queueQueryBuilders(em, [{ execute: { raw: [{ event_id: EVENT_ID }] } }])
        const test = (id: string) => ({ id, name: id, passed: true, durationMs: 1, message: "" })

        await service.upload(
            DEVICE,
            labUpload({
                kind: "lab.tests",
                labTests: { commit: "b".repeat(40), chaosOn: ["drop", "ghost"], tests: [test("t1"), test("x9")] },
            }),
        )

        expect(em.save).toHaveBeenCalledWith(
            RelayLabStateEntity,
            expect.objectContaining({
                boot: {},
                chaosOn: ["drop"],
                tests: { commit: "b".repeat(40), tests: [test("t1")] },
            }),
        )
    })

    it("merges mirrored files of the contract and refuses a file the learner does not edit", async () => {
        const { service, em } = await build({ state: stateRow() })
        queueQueryBuilders(em, [{ execute: { raw: [{ event_id: EVENT_ID }] } }])
        const file = { path: "src/app.ts", sha256: "e".repeat(64), text: "new" }

        await service.upload(
            DEVICE,
            labUpload({ kind: "lab.files", labFiles: { commit: "b".repeat(40), files: [file] } }),
        )

        expect(em.save).toHaveBeenCalledWith(
            RelayLabStateEntity,
            expect.objectContaining({ files: { commit: "b".repeat(40), files: [file] } }),
        )
        await expect(
            service.upload(
                DEVICE,
                labUpload({
                    kind: "lab.files",
                    labFiles: { commit: "b".repeat(40), files: [{ ...file, path: "x.ts" }] },
                }),
            ),
        ).rejects.toMatchObject({ code: RelayErrorCode.PayloadInvalid })
    })

    it("refuses an upload outside a lab task and one for an unknown lab", async () => {
        const { service, contracts } = await build()

        await expect(service.upload(DEVICE, labUpload({ taskId: "proj-1" }))).rejects.toMatchObject({
            code: RelayErrorCode.PayloadInvalid,
        })
        contracts.getContract.mockResolvedValue(null)
        await expect(
            service.upload(DEVICE, labUpload({ boot: { stage: "seed", status: "done", detail: "", durationMs: 1 } })),
        ).rejects.toMatchObject({ code: RelayErrorCode.LabNotFound })
    })
})

const gradeOf = (): RelayLabGradeFacts => {
    const unsigned: RelayLabGradeFacts = {
        submissionId: SUBMISSION_ID,
        nonce: NONCE,
        commit: "b".repeat(40),
        tests: [{ id: "h1", passed: true, durationMs: 9, message: "secret" }],
        signature: "",
    }
    return {
        ...unsigned,
        signature: sign(null, Buffer.from(gradePayloadOf(unsigned), "utf8"), KEYS.privateKey).toString("base64"),
    }
}

describe("RelayLabService upload of a grade", () => {
    const running = () => labSubmissionRow({ id: SUBMISSION_ID, status: "running", nonce: NONCE })

    it("grades the running submission from a signed result, keeping no test message", async () => {
        const { service, em } = await build({ device: DEVICE_ROW })
        queueQueryBuilders(em, [{ execute: { raw: [{ event_id: EVENT_ID }] } }, { getOne: running() }])

        await service.upload(DEVICE, labUpload({ kind: "lab.grade", grade: gradeOf() }))

        expect(em.update).toHaveBeenCalledWith(
            RelayLabSubmissionEntity,
            { id: SUBMISSION_ID, status: "running" },
            {
                status: "graded",
                commitSha: "b".repeat(40),
                tests: [{ id: "h1", passed: true, durationMs: 9 }],
                passed: true,
                gradedAt: new Date(NOW),
            },
        )
    })

    it("rejects a result with a bad signature and ignores one for a submission that is not running", async () => {
        const { service, em } = await build({ device: DEVICE_ROW })
        queueQueryBuilders(em, [
            { execute: { raw: [{ event_id: EVENT_ID }] } },
            { getOne: running() },
            { execute: { raw: [{ event_id: EVENT_ID }] } },
            { getOne: labSubmissionRow({ id: SUBMISSION_ID, status: "graded", nonce: NONCE }) },
        ])

        await service.upload(DEVICE, labUpload({ kind: "lab.grade", grade: { ...gradeOf(), signature: "AAAA" } }))
        await service.upload(DEVICE, labUpload({ kind: "lab.grade", grade: gradeOf() }))

        expect(em.update).toHaveBeenCalledTimes(1)
        expect(em.update).toHaveBeenCalledWith(
            RelayLabSubmissionEntity,
            { id: SUBMISSION_ID, status: "running" },
            { status: "rejected", rejectReason: "signature-invalid", gradedAt: new Date(NOW) },
        )
    })

    it("refuses a result for another lab's or another learner's submission", async () => {
        const { service, em } = await build({ device: DEVICE_ROW })
        queueQueryBuilders(em, [
            { execute: { raw: [{ event_id: EVENT_ID }] } },
            { getOne: labSubmissionRow({ id: SUBMISSION_ID, courseId: "other" }) },
            { execute: { raw: [{ event_id: EVENT_ID }] } },
            {
                getOne: labSubmissionRow({
                    id: SUBMISSION_ID,
                    learnerId: "learner-2",
                    status: "running",
                    nonce: NONCE,
                }),
            },
        ])
        const rejected = { code: RelayErrorCode.GradeRejected }

        await expect(service.upload(DEVICE, labUpload({ kind: "lab.grade", grade: gradeOf() }))).rejects.toMatchObject(
            rejected,
        )
        await expect(service.upload(DEVICE, labUpload({ kind: "lab.grade", grade: gradeOf() }))).rejects.toMatchObject(
            rejected,
        )
    })
})
