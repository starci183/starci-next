import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { fixtureCheckSet } from "@tests/fixtures/builders/check-set.builder"
import { LAB_MANIFEST_FIXTURE } from "@tests/fixtures/builders/relay-lab.builder"
import { ProjectCheckSetService } from "@modules/domain/project"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { REALTIME_HUB, type RealtimeHub } from "@modules/platform/realtime"
import { RelayError, RelayErrorCode } from "./errors/relay.error"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { RELAY_OPTIONS } from "./relay.decorators"
import { RELAY_ENTITLEMENT, type RelayEntitlementPort } from "./relay-entitlement.port"
import { RELAY_HARNESS_READER, type RelayHarnessReaderPort } from "./relay-harness.port"
import {
    RELAY_LESSON_CONTENT,
    RELAY_LESSON_SOURCES,
    type RelayLessonContentPort,
    type RelayLessonSourcePack,
    type RelayLessonSourcesPort,
    type RelayRunnableLesson,
} from "./relay-lesson.port"
import type { RelayUpload } from "./relay-feed.contracts"
import { RelayFeedService } from "./relay-feed.service"
import { RelayLessonService, type LessonScenarioRunView } from "./relay-lesson.service"

const NOW = "2026-11-17T00:00:00.000Z"
const DEVICE = { learnerId: "learner-1", deviceId: "dev-1" }
const TOPIC = { name: "relay:learner-1:dev-1" }
const EVENT_ID = "11111111-1111-4111-8111-111111111111"
const OPTIONS = {
    verifyUrl: "https://starci.org/pair",
    pairingTtlSeconds: 600,
    freeDeviceLimit: 1,
    premiumDeviceLimit: 5,
    manifestSigningKey: null,
}

const packOf = (text: string): RelayLessonSourcePack => ({
    lessonId: "idem",
    commit: "v1",
    sha256: "f".repeat(64),
    content: Buffer.from(text),
})

const STORED: RelayRunnableLesson = {
    version: "v1-content",
    source: packOf("source"),
    bugs: packOf("bugs"),
    essential: {
        opener: [],
        invariants: [{ id: "once", text: "charged once" }],
        scenarios: [{ id: "retry", title: "Retry", command: "npm test", fault: "dup", guards: [] }],
        challenges: [
            { id: "e", level: "easy", rubric: [], hidden: [{ id: "h1", title: "H1", command: "npm run h1" }] },
            { id: "m", level: "medium", rubric: [], hidden: [{ id: "h2", title: "H2", command: "npm run h2" }] },
        ],
        bugs: {
            tests: [
                { id: "b1", title: "B1", command: "npm run b1", isFinal: false, pass: "p", fail: "f", hints: [] },
                { id: "b2", title: "B2", command: "npm run b2", isFinal: true, pass: "p", fail: "f", hints: [] },
            ],
        },
    },
}

const RESULT: RelayUpload = {
    eventId: EVENT_ID,
    kind: "check.result",
    taskId: "proj-1",
    runId: "run-1",
    checkId: "test",
    passed: true,
    exitCode: 0,
    commit: "abc1234",
}

const build = async () => {
    const em = mockEntityManager()
    const hub = mock<RealtimeHub>({ publish: jest.fn().mockResolvedValue(undefined) })
    const entitlement = mock<RelayEntitlementPort>({ isPremium: jest.fn().mockResolvedValue(true) })
    const checks = mock<ProjectCheckSetService>({ current: jest.fn().mockResolvedValue(fixtureCheckSet()) })
    const lessons = mock<RelayLessonService>({ allGreen: jest.fn().mockResolvedValue(true) })
    const content = mock<RelayLessonContentPort>({
        requireAccess: jest.fn().mockResolvedValue(undefined),
        runnable: jest.fn().mockResolvedValue(STORED),
    })
    const sources = mock<RelayLessonSourcesPort>()
    const harness = mock<RelayHarnessReaderPort>({
        storedBuilds: jest
            .fn()
            .mockResolvedValue([
                {
                    id: "shop",
                    runtime: { dir: ".", install: "npm ci", e2e: "npm run e2e", report: "j.xml" },
                    keys: [],
                    stages: [],
                },
            ]),
        pack: jest.fn().mockResolvedValue({ sha256: "a".repeat(64), commit: "v1", content: Buffer.from("tgz") }),
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            RelayFeedService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: REALTIME_HUB, useValue: hub },
            { provide: RELAY_ENTITLEMENT, useValue: entitlement },
            { provide: ProjectCheckSetService, useValue: checks },
            { provide: RELAY_OPTIONS, useValue: OPTIONS },
            { provide: RelayLessonService, useValue: lessons },
            { provide: RELAY_LESSON_CONTENT, useValue: content },
            { provide: RELAY_LESSON_SOURCES, useValue: sources },
            { provide: RELAY_HARNESS_READER, useValue: harness },
        ],
    }).compile()
    return { service: moduleRef.get(RelayFeedService), em, hub, entitlement, lessons, content, sources, harness }
}

const buildBare = async () => {
    const em = mockEntityManager()
    const hub = mock<RealtimeHub>({ publish: jest.fn().mockResolvedValue(undefined) })
    const entitlement = mock<RelayEntitlementPort>({ isPremium: jest.fn().mockResolvedValue(false) })
    const checks = mock<ProjectCheckSetService>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            RelayFeedService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: REALTIME_HUB, useValue: hub },
            { provide: RELAY_ENTITLEMENT, useValue: entitlement },
            { provide: ProjectCheckSetService, useValue: checks },
            { provide: RELAY_OPTIONS, useValue: OPTIONS },
        ],
    }).compile()
    return { service: moduleRef.get(RelayFeedService), em, hub }
}

describe("RelayFeedService project manifest", () => {
    it("signs and publishes the default check of a project for a premium learner", async () => {
        const { service, hub } = await build()

        const signed = await service.manifest(DEVICE, "proj-1")

        expect(signed.body.taskId).toBe("proj-1")
        expect(signed.body.checks).toEqual([{ id: "test", command: "npm test", cwd: ".", timeoutMs: 600_000 }])
        expect(hub.publish).toHaveBeenCalledWith(TOPIC, {
            id: `manifest:${signed.body.manifestId}`,
            type: "manifest",
            manifest: signed,
        })
    })

    it("carries the learner's test command and the milestone's concepts, and refuses an unknown milestone", async () => {
        const { service } = await build()

        const signed = await service.manifest(DEVICE, "proj-1", {
            milestone: "bf-http-foundation",
            testCommand: "pnpm test",
        })

        expect(signed.body.checks[0]?.command).toBe("pnpm test")
        expect(signed.body.plan?.milestone).toBe("bf-http-foundation")
        expect(signed.body.plan?.concepts).toContain("error-contract")
        await expect(service.manifest(DEVICE, "proj-1", { milestone: "nope" })).rejects.toMatchObject({
            code: RelayErrorCode.PayloadInvalid,
        })
    })

    it("refuses a malformed task, a lab task, lesson asks on a non-lesson task and a learner without Premium", async () => {
        const { service, hub } = await buildBare()
        const invalid = { code: RelayErrorCode.PayloadInvalid }

        await expect(service.manifest(DEVICE, "bad task")).rejects.toMatchObject(invalid)
        await expect(service.manifest(DEVICE, "course:c1/l1")).rejects.toMatchObject(invalid)
        await expect(service.manifest(DEVICE, "harness:x", { scenario: "retry" })).rejects.toMatchObject(invalid)
        await expect(service.manifest(DEVICE, "proj-1")).rejects.toMatchObject({
            code: RelayErrorCode.ProjectPremiumRequired,
        })
        expect(hub.publish).not.toHaveBeenCalled()
    })
})

describe("RelayFeedService lesson manifest", () => {
    it("signs the lesson section with no checks, asking Scenarios access", async () => {
        const { service, content } = await build()

        const signed = await service.manifest(DEVICE, "lesson:idem")

        expect(content.requireAccess).toHaveBeenCalledWith({
            learnerId: "learner-1",
            phase: "apply",
            isPremium: undefined,
            part: "3-scenarios",
        })
        expect(signed.body.checks).toEqual([])
        expect(signed.body.lesson?.source.url).toBe("/api/relay/lessons/idem/source.tgz")
    })

    it("is not runnable without the lesson ports, a stored lesson or its source", async () => {
        const notRunnable = { code: RelayErrorCode.LessonNotRunnable }
        await expect((await buildBare()).service.manifest(DEVICE, "lesson:idem")).rejects.toMatchObject(notRunnable)
        const { service, content } = await build()
        content.runnable.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...STORED, source: null })

        await expect(service.manifest(DEVICE, "lesson:idem")).rejects.toMatchObject(notRunnable)
        await expect(service.manifest(DEVICE, "lesson:idem")).rejects.toMatchObject(notRunnable)
    })

    it("locks the first tier until every bug-pack test is green, asking Apply access", async () => {
        const { service, content, lessons } = await build()
        lessons.allGreen.mockResolvedValue(false)

        await expect(service.manifest(DEVICE, "lesson:idem", { challenge: "easy" })).rejects.toMatchObject({
            code: RelayErrorCode.ChallengeLocked,
        })
        expect(content.requireAccess).toHaveBeenCalledWith(expect.objectContaining({ part: "4-apply" }))
        expect(lessons.allGreen).toHaveBeenCalledWith("learner-1", "idem", ["bug:b1", "bug:b2"])
    })

    it("opens a tier once the hidden scenarios of the tier below are green", async () => {
        const { service, lessons } = await build()

        const signed = await service.manifest(DEVICE, "lesson:idem", { challenge: "medium" })

        expect(lessons.allGreen).toHaveBeenCalledWith("learner-1", "idem", ["h1"])
        expect(signed.body.lesson?.challenge?.scenarios.map((scenario) => scenario.id)).toEqual(["h2"])
    })

    it("signs the bug pack with its final test once the other tests are green, and refuses one with no tarball", async () => {
        const { service, content, lessons } = await build()

        const signed = await service.manifest(DEVICE, "lesson:idem", { bugs: true })

        expect(lessons.allGreen).toHaveBeenCalledWith("learner-1", "idem", ["bug:b1"])
        expect(signed.body.lesson?.bugs?.source.url).toBe("/api/relay/lessons/idem/bugs.tgz")
        expect(signed.body.lesson?.bugs?.tests.map((test) => test.id)).toEqual(["b1", "b2"])
        content.runnable.mockResolvedValue({ ...STORED, bugs: null })
        await expect(service.manifest(DEVICE, "lesson:idem", { bugs: true })).rejects.toMatchObject({
            code: RelayErrorCode.LessonNotRunnable,
        })
    })
})

describe("RelayFeedService harness and lab manifests", () => {
    it("signs a stored build, a doctor and a trial from their packs, with no checks", async () => {
        const { service, harness } = await build()

        const shop = await service.manifest(DEVICE, "harness:build:shop")
        const doctor = await service.manifest(DEVICE, "harness:doctor:claude")
        const trial = await service.manifest(DEVICE, "harness:trial:skip-tests")

        expect([shop.body.harness?.kind, doctor.body.harness?.kind, trial.body.harness?.kind]).toEqual([
            "build",
            "doctor",
            "trial",
        ])
        expect(harness.pack.mock.calls).toEqual([
            ["build", "shop"],
            ["doctor-pack", "claude"],
            ["trap", "skip-tests"],
        ])
    })

    it("is not found without the harness port, for an unknown build or an empty pack", async () => {
        const notFound = { code: RelayErrorCode.HarnessNotFound }
        await expect((await buildBare()).service.manifest(DEVICE, "harness:build:shop")).rejects.toMatchObject(notFound)
        const { service, harness } = await build()

        await expect(service.manifest(DEVICE, "harness:build:other")).rejects.toMatchObject(notFound)
        harness.pack.mockResolvedValue({ sha256: "a".repeat(64), commit: "v1", content: new Uint8Array() })
        await expect(service.manifest(DEVICE, "harness:trial:t")).rejects.toMatchObject(notFound)
    })

    it("signs a lab action under its course task and pushes it", async () => {
        const { service, hub } = await build()

        const signed = await service.labManifest(DEVICE, LAB_MANIFEST_FIXTURE)

        expect(signed.body.taskId).toBe(`course:${LAB_MANIFEST_FIXTURE.courseId}/${LAB_MANIFEST_FIXTURE.lessonId}`)
        expect(signed.body.lab).toEqual(LAB_MANIFEST_FIXTURE)
        expect(hub.publish).toHaveBeenCalledWith(TOPIC, expect.objectContaining({ type: "manifest" }))
    })

    it("signs the one allowlisted run command of a scenario, and refuses a malformed scenario id", async () => {
        const { service, content } = await build()

        const signed = await service.scenarioManifest(DEVICE, {
            lessonId: "idem",
            scenarioId: "retry",
            guardsOff: ["lock"],
        })

        expect(signed.body.taskId).toBe("lesson:idem")
        expect(signed.body.checks[0]?.command).toBe("starci-relay run idem --scenario retry --guard lock=off")
        expect(content.requireAccess).toHaveBeenCalledWith(expect.objectContaining({ part: "3-scenarios" }))
        await expect(
            service.scenarioManifest(DEVICE, { lessonId: "idem", scenarioId: "Bad Id", guardsOff: [] }),
        ).rejects.toMatchObject({
            code: RelayErrorCode.PayloadInvalid,
        })
    })
})

describe("RelayFeedService lesson downloads", () => {
    it("hands the source tarball after Source access and the bug tarball after Scenarios access", async () => {
        const { service, content, sources } = await build()
        sources.archive.mockResolvedValue(packOf("src"))
        sources.bugsArchive.mockResolvedValue(packOf("bug"))

        await expect(service.sourceDownload(DEVICE, "idem")).resolves.toEqual(packOf("src"))
        await expect(service.bugsDownload(DEVICE, "idem")).resolves.toEqual(packOf("bug"))
        expect(sources.archive).toHaveBeenCalledWith("idem")
        expect(content.requireAccess).toHaveBeenCalledWith(expect.objectContaining({ part: "2-source" }))
    })

    it("refuses a malformed lesson id before reading anything, and is not runnable without a port or a tarball", async () => {
        const { service, content, sources } = await build()
        sources.bugsArchive.mockResolvedValue(null)

        await expect(service.sourceDownload(DEVICE, "../etc")).rejects.toMatchObject({
            code: RelayErrorCode.PayloadInvalid,
        })
        expect(content.requireAccess).not.toHaveBeenCalled()
        await expect(service.bugsDownload(DEVICE, "idem")).rejects.toMatchObject({
            code: RelayErrorCode.LessonNotRunnable,
        })
        await expect((await buildBare()).service.sourceDownload(DEVICE, "idem")).rejects.toMatchObject({
            code: RelayErrorCode.LessonNotRunnable,
        })
    })
})

const runOf = (scenarioId: string, challengeTier: string | null): LessonScenarioRunView => ({
    scenarioId,
    status: "passed",
    runId: `run-${scenarioId}`,
    slot: challengeTier === null ? "scenario" : "challenge",
    ref: null,
    exitCode: 0,
    durationMs: 1,
    commit: null,
    output: null,
    challengeTier,
    guardsOff: [],
    concepts: [],
    why: null,
    ledger: null,
    received: null,
    at: NOW,
})

describe("RelayFeedService lessonRuns", () => {
    const RUNS = [runOf("retry", null), runOf("h1", "easy"), runOf("bug:b1", null)]

    it("returns only the runs of the parts the learner may read, never bug-pack runs", async () => {
        const { service, content, lessons } = await build()
        lessons.runs.mockResolvedValue(RUNS)
        content.mayReadPart.mockImplementation((_learnerId, part) => Promise.resolve(part === "3-scenarios"))

        await expect(service.lessonRuns("learner-1", "idem")).resolves.toEqual([RUNS[0]])
        content.mayReadPart.mockResolvedValue(true)
        await expect(service.lessonRuns("learner-1", "idem")).resolves.toEqual([RUNS[0], RUNS[1]])
        expect(lessons.runs).toHaveBeenCalledWith("learner-1", "idem")
    })

    it("refuses a learner who may read neither part with the access error, and is not runnable without the ports", async () => {
        const { service, content } = await build()
        const locked = new RelayError({ code: RelayErrorCode.ChallengeLocked })
        content.mayReadPart.mockResolvedValue(false)
        content.requireAccess.mockRejectedValue(locked)

        await expect(service.lessonRuns("learner-1", "idem")).rejects.toBe(locked)
        await expect((await buildBare()).service.lessonRuns("learner-1", "idem")).rejects.toMatchObject({
            code: RelayErrorCode.LessonNotRunnable,
        })
    })
})

describe("RelayFeedService runEvents", () => {
    it("maps the learner's stored results and logs", async () => {
        const { service, em } = await buildBare()
        const at = new Date(NOW)
        const result = Object.assign(new RelayEventEntity(), {
            runId: "r1",
            kind: "check.result",
            checkId: "dup",
            passed: true,
            exitCode: 0,
            commitSha: "abc1234",
            body: null,
            createdAt: at,
        })
        const log = Object.assign(new RelayEventEntity(), {
            runId: "r1",
            kind: "log",
            checkId: null,
            passed: null,
            exitCode: null,
            commitSha: null,
            body: "line",
            createdAt: at,
        })
        queueQueryBuilders(em, [{ getMany: [result, log] }])

        await expect(service.runEvents("learner-1", "lesson:outbox")).resolves.toEqual([
            {
                runId: "r1",
                kind: "check.result",
                checkId: "dup",
                passed: true,
                exitCode: 0,
                commit: "abc1234",
                text: null,
                at: NOW,
            },
            {
                runId: "r1",
                kind: "log",
                checkId: "",
                passed: null,
                exitCode: null,
                commit: null,
                text: "line",
                at: NOW,
            },
        ])
    })
})

describe("RelayFeedService upload", () => {
    it("stores a new event once and acknowledges it, the manifest id as an ack's body", async () => {
        const { service, em, hub } = await build()
        em.findOne.mockResolvedValue(null)
        em.save.mockResolvedValue(new RelayEventEntity())

        await expect(service.upload(DEVICE, RESULT)).resolves.toEqual({ eventId: EVENT_ID, accepted: true })
        await service.upload(DEVICE, {
            eventId: EVENT_ID,
            kind: "manifest.ack",
            taskId: "proj-1",
            runId: "run-1",
            manifestId: "m1",
        })

        expect(em.save).toHaveBeenNthCalledWith(
            1,
            RelayEventEntity,
            expect.objectContaining({
                deviceId: "dev-1",
                eventId: EVENT_ID,
                learnerId: "learner-1",
                checkId: "test",
                commitSha: "abc1234",
                body: null,
                createdAt: new Date(NOW),
            }),
        )
        expect(em.save).toHaveBeenNthCalledWith(
            2,
            RelayEventEntity,
            expect.objectContaining({ body: "m1", detail: null }),
        )
        expect(hub.publish).toHaveBeenCalledWith(TOPIC, { id: `ack:${EVENT_ID}`, type: "ack", eventId: EVENT_ID })
    })

    it("acknowledges a resend again without storing it twice", async () => {
        const { service, em, hub } = await build()
        em.findOne.mockResolvedValue(new RelayEventEntity())

        await expect(service.upload(DEVICE, RESULT)).resolves.toEqual({ eventId: EVENT_ID, accepted: true })
        expect(em.save).not.toHaveBeenCalled()
        expect(hub.publish).toHaveBeenCalledTimes(1)
    })

    it("refuses a malformed upload, a lab kind and a project upload without Premium", async () => {
        const { service } = await buildBare()

        await expect(service.upload(DEVICE, { ...RESULT, eventId: "x" })).rejects.toMatchObject({
            code: RelayErrorCode.PayloadInvalid,
        })
        await expect(
            service.upload(DEVICE, { ...RESULT, kind: "lab.tests", taskId: "course:c1/l1" }),
        ).rejects.toMatchObject({
            code: RelayErrorCode.PayloadInvalid,
        })
        await expect(service.upload(DEVICE, RESULT)).rejects.toMatchObject({
            code: RelayErrorCode.ProjectPremiumRequired,
        })
    })

    it("is unavailable when the event store fails to read or to write", async () => {
        const { service, em } = await build()
        em.findOne.mockRejectedValueOnce(new Error("down")).mockResolvedValue(null)
        em.save.mockRejectedValue(new Error("down"))

        await expect(service.upload(DEVICE, RESULT)).rejects.toMatchObject({ code: RelayErrorCode.Unavailable })
        await expect(service.upload(DEVICE, RESULT)).rejects.toMatchObject({ code: RelayErrorCode.Unavailable })
    })
})
