import { createHash, generateKeyPairSync } from "node:crypto"
import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { labSubmissionRow } from "@tests/fixtures/builders/relay-lab.builder"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { REALTIME_HUB, type RealtimeHub } from "@modules/platform/realtime"
import { RelayError, RelayErrorCode } from "./errors/relay.error"
import { RelayDeviceEntity } from "./persistence/entities/relay-device.entity"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { RelayLabStateEntity } from "./persistence/entities/relay-lab-state.entity"
import { RelayLabSubmissionEntity } from "./persistence/entities/relay-lab-submission.entity"
import { RelayDeviceService } from "./relay-device.service"
import { RELAY_ENTITLEMENT, type RelayEntitlementPort } from "./relay-entitlement.port"
import type { SignedManifest } from "./relay-feed.contracts"
import { RelayFeedService } from "./relay-feed.service"
import { RELAY_LAB_CASES, type RelayLabCasesPort } from "./relay-lab-cases.port"
import { RELAY_LAB_CONTRACT, type RelayLabContractPort } from "./relay-lab-contract.port"
import type { ManifestLab, RelayLabContract } from "./relay-lab.contracts"
import { RelayLabService } from "./relay-lab.service"
import type { RelayDevice } from "./relay.contracts"

const NOW = "2026-11-17T00:00:00.000Z"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'
const DEVICE = { learnerId: "learner-1", deviceId: "dev-1" }
const SUBMITTER = { learnerId: "learner-1", accessToken: "signed-token" }
const TASK = "course:c1/l1"
const SUBMISSION_ID = "22222222-2222-4222-8222-222222222222"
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

describe("RelayLabService view", () => {
    it("shows an untouched lab as setup with the contract's tests", async () => {
        const { service, em } = await build()
        queueQueryBuilders(em, [{ getMany: [] }])

        const view = await service.view("learner-1", "c1", "l1")

        expect(view).toEqual(
            expect.objectContaining({
                device: "online",
                phase: "setup",
                connectionLost: false,
                latestSubmission: null,
            }),
        )
        expect(view.tests.map((test) => test.passed)).toEqual([null, null])
    })

    it("shows the synced state, the log tails and the newest submission, unlocking the solution once solved", async () => {
        const { service, em, devices } = await build({ state: stateRow(), solved: 1 })
        devices.devices.mockResolvedValue([{ ...ONLINE, online: false }])
        const log = Object.assign(new RelayEventEntity(), { checkId: "api", body: "listening" })
        queueQueryBuilders(em, [{ getMany: [log] }])
        em.findOne.mockImplementation((entity: unknown) =>
            Promise.resolve(entity === RelayLabSubmissionEntity ? labSubmissionRow() : stateRow()),
        )

        const view = await service.view("learner-1", "c1", "l1")

        expect(view.phase).toBe("ready")
        expect(view.tests[0]).toEqual({
            id: "t1",
            name: { vi: "Test 1", en: "Test 1" },
            passed: false,
            durationMs: 3,
            message: "boom",
        })
        expect(view.files).toEqual([{ path: "src/app.ts", text: "old", sha256: "d".repeat(64) }])
        expect(view.logs).toEqual([{ service: "api", lines: ["listening"] }])
        expect(view).toEqual(
            expect.objectContaining({
                device: "offline",
                connectionLost: true,
                chaosOn: ["drop"],
                lastSyncedAt: NOW,
                matrix: { steps: ["s1"], faults: ["f1"] },
                solutionUnlocked: true,
                frameworkUnlocked: true,
            }),
        )
        expect(view.latestSubmission?.id).toBe("s1")
    })

    it("refuses bad ids and an unknown lab, opens a free lesson and refuses a locked one", async () => {
        const { service, em, entitlement, contracts } = await build()
        queueQueryBuilders(em, [{ getMany: [] }])
        entitlement.getHasActiveEntitlement.mockResolvedValue(false)

        await expect(service.view("learner-1", "Bad Id", "l1")).rejects.toMatchObject({
            code: RelayErrorCode.LabNotFound,
        })
        await expect(service.view("learner-1", "c1", "l1")).rejects.toMatchObject({
            code: RelayErrorCode.LabPremiumRequired,
        })
        contracts.getIsFreeLesson.mockResolvedValue(true)
        await expect(service.view("learner-1", "c1", "l1")).resolves.toEqual(
            expect.objectContaining({ lessonId: "l1" }),
        )
        contracts.getContract.mockResolvedValue(null)
        await expect(service.view("learner-1", "c1", "l1")).rejects.toMatchObject({ code: RelayErrorCode.LabNotFound })
    })
})

describe("RelayLabService actions", () => {
    it("asks the online device to boot in the folder the learner named", async () => {
        const { service, feed } = await build()

        await expect(service.start("learner-1", "c1", "l1", "~/labs/l1")).resolves.toEqual({
            device: "Laptop",
            action: "boot",
            manifestId: "m1",
        })
        const lab = feed.labManifest.mock.calls[0]?.[1]
        expect(feed.labManifest).toHaveBeenCalledWith({ learnerId: "learner-1", deviceId: "dev-1" }, expect.anything())
        expect(lab).toEqual(expect.objectContaining({ action: "boot", learnerDir: "~/labs/l1", chaosOn: [] }))
        expect(lab?.source.url).toContain("bugs.tgz")
        expect(lab?.solution).toBeUndefined()
    })

    it("refuses a folder text with a control character before asking anything", async () => {
        const { service, feed } = await build()

        expect(() => service.start("learner-1", "c1", "l1", "bad\ndir")).toThrow(RelayError)
        expect(feed.labManifest).not.toHaveBeenCalled()
    })

    it("runs the tests with the stored chaos, and links the solution and the framework once solved", async () => {
        const { service, feed } = await build({ state: stateRow(), solved: 1 })

        await service.runTests("learner-1", "c1", "l1")

        const lab = feed.labManifest.mock.calls[0]?.[1]
        expect(lab).toEqual(expect.objectContaining({ action: "test", chaosOn: ["drop"] }))
        expect(lab?.solution?.url).toContain("solution.tgz")
        expect(lab?.framework?.nestjs.url).toContain("framework/nestjs.tgz")
    })

    it("switches only known chaos, and needs an online device and a lesson branch", async () => {
        const { service, feed, devices, contracts } = await build()

        await service.setChaos("learner-1", "c1", "l1", ["drop"])
        expect(feed.labManifest.mock.calls[0]?.[1]).toEqual(
            expect.objectContaining({ action: "chaos", chaosOn: ["drop"] }),
        )
        await expect(service.setChaos("learner-1", "c1", "l1", ["nope"])).rejects.toMatchObject({
            code: RelayErrorCode.PayloadInvalid,
        })
        contracts.getLabFiles.mockResolvedValue([])
        await expect(service.runTests("learner-1", "c1", "l1")).rejects.toMatchObject({
            code: RelayErrorCode.LabNotFound,
        })
        devices.devices.mockResolvedValue([])
        await expect(service.runTests("learner-1", "c1", "l1")).rejects.toMatchObject({
            code: RelayErrorCode.DeviceOffline,
        })
    })
})

describe("RelayLabService archive", () => {
    it("packs the lesson branch for anyone who may open the lab", async () => {
        const { service, contracts } = await build()

        const archive = await service.archive(DEVICE, "c1", "l1", "bugs")

        expect(archive.content.length).toBeGreaterThan(0)
        expect(archive.sha256).toBe(createHash("sha256").update(archive.content).digest("hex"))
        expect(contracts.getLabFiles).toHaveBeenCalledWith("c1", "l1", "bugs")
    })

    it("locks the solution until a submission passed, and is not found when the cut has no files", async () => {
        const locked = await build()
        await expect(locked.service.archive(DEVICE, "c1", "l1", "solution")).rejects.toMatchObject({
            code: RelayErrorCode.LabSolutionLocked,
        })
        const solved = await build({ solved: 1 })
        solved.contracts.getLabFiles.mockResolvedValue([])
        await expect(solved.service.archive(DEVICE, "c1", "l1", "solution")).rejects.toMatchObject({
            code: RelayErrorCode.LabNotFound,
        })
    })
})

const SUBMISSION = { hintsOpened: 1, timeSpentMs: 1000 }

describe("RelayLabService submit", () => {
    it("opens a running submission under the lab lock and asks the device to grade it", async () => {
        const { service, em, tx, feed } = await build({ state: stateRow(), device: DEVICE_ROW })
        const [, insert] = queueQueryBuilders(em, [{ getMany: [] }, { execute: { raw: [{ id: SUBMISSION_ID }] } }])

        await expect(service.submit(SUBMITTER, "c1", "l1", SUBMISSION)).resolves.toEqual({
            submissionId: SUBMISSION_ID,
            device: "Laptop",
            action: "grade",
            manifestId: "m1",
        })
        expect(tx.commits).toBe(1)
        expect(insert?.callsOf("values")[0]?.[0]).toEqual(
            expect.objectContaining({
                learnerId: "learner-1",
                status: "queued",
                hintsOpened: 1,
                timeSpentMs: 1000,
                deviceId: "dev-1",
            }),
        )
        expect(em.update).toHaveBeenCalledWith(
            RelayLabSubmissionEntity,
            { id: SUBMISSION_ID, status: "queued" },
            { status: "running" },
        )
        const grade = feed.labManifest.mock.calls[0]?.[1].grade
        expect(grade).toEqual(
            expect.objectContaining({ submissionId: SUBMISSION_ID, command: "npm run grade", commit: "a".repeat(40) }),
        )
    })

    it("refuses while a recent submission runs, and times out a stale one before opening the next", async () => {
        const { service, em } = await build({ device: DEVICE_ROW })
        queueQueryBuilders(em, [
            { getMany: [labSubmissionRow({ status: "running", createdAt: new Date(NOW) })] },
            { getMany: [labSubmissionRow({ status: "running", createdAt: new Date("2026-11-16T00:00:00.000Z") })] },
            { execute: { raw: [{ id: SUBMISSION_ID }] } },
        ])

        await expect(service.submit(SUBMITTER, "c1", "l1", SUBMISSION)).rejects.toMatchObject({
            code: RelayErrorCode.LabSubmissionRunning,
        })
        await expect(service.submit(SUBMITTER, "c1", "l1", SUBMISSION)).resolves.toEqual(
            expect.objectContaining({ submissionId: SUBMISSION_ID }),
        )
        expect(em.update).toHaveBeenCalledWith(RelayLabSubmissionEntity, expect.anything(), {
            status: "rejected",
            rejectReason: "timed-out",
            gradedAt: new Date(NOW),
        })
    })
})

describe("RelayLabService hidden files", () => {
    const HIDDEN_BASE64 = Buffer.from(HIDDEN_TEXT, "utf8").toString("base64")
    const carriesHidden = (value: unknown): boolean => {
        const text = JSON.stringify(value)
        return text.includes(HIDDEN_BASE64) || text.includes(JSON.stringify(HIDDEN_TEXT).slice(1, -1))
    }

    it("go into the grading manifest of a submission whose cases are green, and nowhere else", async () => {
        const { service, em, feed, contracts, cases } = await build({
            state: stateRow(),
            device: DEVICE_ROW,
            solved: 1,
        })
        queueQueryBuilders(em, [{ getMany: [] }, { getMany: [] }, { execute: { raw: [{ id: SUBMISSION_ID }] } }])

        const view = await service.view("learner-1", "c1", "l1")
        const archives = await Promise.all(
            (["bugs", "solution", "framework:nestjs"] as const).map((cut) => service.archive(DEVICE, "c1", "l1", cut)),
        )
        await service.start("learner-1", "c1", "l1")
        await service.runTests("learner-1", "c1", "l1")
        await service.setChaos("learner-1", "c1", "l1", ["drop"])

        expect(archives).toHaveLength(3)
        expect(carriesHidden([view, ...feed.labManifest.mock.calls])).toBe(false)
        expect(contracts.getHiddenFiles).not.toHaveBeenCalled()

        cases.allGreen.mockResolvedValueOnce(false)
        await expect(service.submit(SUBMITTER, "c1", "l1", SUBMISSION)).rejects.toMatchObject({
            code: RelayErrorCode.LabCasesNotGreen,
        })
        expect(contracts.getHiddenFiles).not.toHaveBeenCalled()

        const answer = await service.submit(SUBMITTER, "c1", "l1", SUBMISSION)

        expect(cases.allGreen).toHaveBeenLastCalledWith("signed-token", "l1")
        expect(carriesHidden(answer)).toBe(false)
        expect(carriesHidden(feed.labManifest.mock.calls.at(-1))).toBe(true)
    })
})

describe("RelayLabService submit failures", () => {
    it("rejects the submission as push-failed when the manifest cannot be pushed", async () => {
        const { service, em, feed } = await build({ device: DEVICE_ROW })
        queueQueryBuilders(em, [{ getMany: [] }, { execute: { raw: [{ id: SUBMISSION_ID }] } }])
        const down = new Error("hub down")
        feed.labManifest.mockRejectedValue(down)

        await expect(service.submit(SUBMITTER, "c1", "l1", SUBMISSION)).rejects.toBe(down)
        expect(em.update).toHaveBeenCalledWith(
            RelayLabSubmissionEntity,
            { id: SUBMISSION_ID, status: "running" },
            { status: "rejected", rejectReason: "push-failed", gradedAt: new Date(NOW) },
        )
    })

    it("is unavailable when the insert returns no id", async () => {
        const { service, em, tx } = await build({ device: DEVICE_ROW })
        queueQueryBuilders(em, [{ getMany: [] }, { execute: { raw: [] } }])

        await expect(service.submit(SUBMITTER, "c1", "l1", SUBMISSION)).rejects.toMatchObject({
            code: RelayErrorCode.Unavailable,
        })
        expect(tx.rollbacks).toBe(1)
    })

    it("refuses a bad submission, red cases, no hidden tests, unsound hidden files and a device without a key", async () => {
        const { service, contracts, cases } = await build()
        const submit = () => service.submit(SUBMITTER, "c1", "l1", SUBMISSION)

        await expect(service.submit(SUBMITTER, "c1", "l1", { hintsOpened: -1, timeSpentMs: 0 })).rejects.toMatchObject({
            code: RelayErrorCode.PayloadInvalid,
        })
        await expect(submit()).rejects.toMatchObject({ code: RelayErrorCode.DeviceKeyMissing })
        contracts.getHiddenFiles.mockResolvedValueOnce([{ path: "../escape.ts", text: "x", sha256: "0".repeat(64) }])
        await expect(submit()).rejects.toMatchObject({ code: RelayErrorCode.Unavailable })
        contracts.getHiddenTestIds.mockResolvedValueOnce([])
        await expect(submit()).rejects.toMatchObject({ code: RelayErrorCode.LabNotFound })
        cases.allGreen.mockResolvedValueOnce(false)
        await expect(submit()).rejects.toMatchObject({ code: RelayErrorCode.LabCasesNotGreen })
    })
})
