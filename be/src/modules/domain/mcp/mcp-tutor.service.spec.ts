import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { AttemptOpenerService } from "@modules/domain/attempt"
import { LessonReadService, type LessonView } from "@modules/domain/lesson"
import { McpError, McpErrorCode } from "./errors/mcp.error"
import type { McpCatalog, McpLesson } from "./mcp.contracts"
import { MCP_OPTIONS } from "./mcp.decorators"
import type { McpConfig } from "./mcp-config.mapper"
import { McpHarnessService } from "./mcp-harness.service"
import {
    MCP_RELAY_DEVICES,
    MCP_RELAY_FEED,
    type McpRelayDevices,
    type McpRelayFeed,
    type McpRelayRunEvent,
} from "./mcp-relay.port"
import type { McpLab } from "./mcp-lab.contracts"
import { McpLabService } from "./mcp-lab.service"
import { McpSourceService } from "./mcp-source.service"
import { McpTutorService, type McpLessonAnswer } from "./mcp-tutor.service"
import { McpVectorService } from "./mcp-vector.service"

describe("McpTutorService", () => {
    it("returns connectInfo and delegates outline to LessonReadService", async () => {
        const lessons = mock<LessonReadService>({
            find: jest.fn().mockResolvedValue({
                id: "outbox",
                title: "Outbox",
                description: "Desc",
                learningOutcomes: [{ id: "o1", text: "Outcome" }],
                sections: [{ id: "1-essential", phase: "explain", title: "Core", locked: false, body: "Body" }],
                isPremium: false,
            }),
        })
        const source = mock<McpSourceService>()
        const vectors = mock<McpVectorService>({ isConfigured: false })
        const harness = mock<McpHarnessService>()
        const openers = mock<AttemptOpenerService>()
        const devices = mock<McpRelayDevices>({ devices: jest.fn().mockResolvedValue([]) })
        const feed = mock<McpRelayFeed>({ runEvents: jest.fn().mockResolvedValue([]) })
        const options = { tokenLimit: 5, publicUrl: "https://mcp.starci.org", embed: null, qdrant: null }

        const moduleRef = await Test.createTestingModule({
            providers: [
                McpTutorService,
                McpLabService,
                { provide: LessonReadService, useValue: lessons },
                { provide: McpSourceService, useValue: source },
                { provide: McpVectorService, useValue: vectors },
                { provide: McpHarnessService, useValue: harness },
                { provide: AttemptOpenerService, useValue: openers },
                { provide: MCP_OPTIONS, useValue: options },
                { provide: MCP_RELAY_DEVICES, useValue: devices },
                { provide: MCP_RELAY_FEED, useValue: feed },
            ],
        }).compile()
        const service = moduleRef.get(McpTutorService)
        expect(service.connectInfo()).toEqual({ endpoint: "https://mcp.starci.org", tokenLimit: 5 })
        const outline = await service.outline("learner-1", "outbox", "en")
        expect(outline.id).toBe("outbox")
        expect(outline.sections).toHaveLength(1)
    })
})

const essentialFixture = (): NonNullable<LessonView["essential"]> => ({
    isLocked: true,
    lockedParts: ["2-source"],
    story: null,
    bugs: null,
    patterns: [],
    reading: null,
    opener: [
        {
            id: "q1",
            activityId: "opener.q1",
            prompt: "Why a key?",
            choices: [
                { id: "c0", label: "Fast" },
                { id: "c1", label: "Once" },
            ],
            sectionId: null,
            sectionRef: null,
            scenarioId: null,
            event: null,
            title: null,
            symptom: null,
            illustration: null,
            probe: null,
            contextDiagram: null,
            contextCaption: null,
            steps: [],
            condition: null,
            technical: null,
            writtenActivityId: null,
        },
    ],
    source: null,
    invariants: [{ id: "one-effect", text: "One effect" }],
    hiddenInvariants: 3,
    architecture: {
        diagram: "graph TD\nA-->B",
        components: [{ name: "api", port: "3000", role: "writes", invariants: ["one-effect"] }],
    },
    codeWalk: [
        {
            id: "w1",
            title: "Claim",
            invariant: "one-effect",
            file: "src/claim.ts",
            line: 9,
            snippet: "const a = 1",
            why: "Without it two relays send twice",
        },
    ],
    scenarios: [
        {
            id: "dup",
            title: "Duplicate",
            fault: "send twice",
            command: "npm test",
            expected: "one credit",
            invariant: "one-effect",
            guards: ["key"],
            hint: "HINT",
            isHintLocked: false,
        },
    ],
    challenges: [
        {
            id: "easy",
            level: "easy",
            title: "Easy",
            brief: "Write the key",
            rubric: [{ id: "r", criterion: "Keys retries", points: 100, isCritical: true }],
            hiddenScenarios: 2,
            writtenRequired: false,
            questions: [],
        },
    ],
})

const viewOf = (partial: Partial<LessonView> = {}): LessonView => ({
    id: "outbox",
    version: "abc1234",
    locale: "en",
    title: "Outbox",
    description: "How to send once",
    category: "backend",
    group: "essentials",
    difficulty: "intermediate",
    minutes: 30,
    implementation: "typescript",
    overview: "Overview text",
    learningOutcomes: [{ id: "o1", text: "Name the invariant" }],
    prerequisites: [],
    references: [],
    topic: { id: "t", title: "Topic" },
    isPremium: true,
    workspace: null,
    workspaces: [],
    sections: [
        {
            id: "1-essential",
            sortIndex: 1,
            phase: "explain",
            title: "Essence",
            locked: false,
            body: "# Essence\n\nSend once with an outbox.",
            activities: [],
        },
        { id: "2-source", sortIndex: 2, phase: "explore", title: "Source", locked: true, body: null, activities: [] },
    ],
    essential: essentialFixture(),
    ...partial,
})

const CATALOG: McpCatalog = {
    commit: "abc1234",
    scenarios: [
        {
            id: "dup",
            title: "Duplicate",
            fault: "send twice",
            invariant: "one-effect",
            guards: ["key"],
            command: "npm test",
        },
    ],
    invariants: [
        { id: "open", name: "Open", statement: "Always open", where: "src/claim.ts:9", revealedBy: null },
        { id: "one-effect", name: "Once", statement: "One effect", where: "/etc/passwd:1", revealedBy: "dup" },
        { id: "later", name: "Later", statement: "Hidden for now", where: null, revealedBy: "other" },
    ],
}

const eventOf = (partial: Partial<McpRelayRunEvent>): McpRelayRunEvent => ({
    runId: "run-1",
    kind: "log",
    checkId: "dup",
    passed: null,
    exitCode: null,
    commit: null,
    text: null,
    at: "2026-11-17T00:00:00.000Z",
    ...partial,
})

interface TutorSetup {
    readonly view?: LessonView
    readonly events?: ReadonlyArray<McpRelayRunEvent>
    readonly vectors?: Partial<McpVectorService>
    readonly devices?: Awaited<ReturnType<McpRelayDevices["devices"]>>
    readonly options?: Partial<McpConfig>
    readonly labs?: Partial<McpLabService>
}

const buildTutor = async (setup: TutorSetup = {}) => {
    const lessons = mock<LessonReadService>({
        find: jest.fn().mockResolvedValue(setup.view ?? viewOf()),
        openerAnswers: jest.fn().mockResolvedValue([]),
    })
    const source = mock<McpSourceService>({
        catalog: jest.fn().mockResolvedValue(CATALOG),
        read: jest.fn().mockResolvedValue({ path: "src/claim.ts" }),
        list: jest.fn().mockResolvedValue({ files: [] }),
        chunks: jest.fn().mockResolvedValue([]),
        keywordSearch: jest.fn().mockResolvedValue([]),
    })
    const vectors = mock<McpVectorService>({ isConfigured: false, ...setup.vectors })
    const labs = mock<McpLabService>({ has: jest.fn().mockResolvedValue(false), ...setup.labs })
    const harness = mock<McpHarnessService>({
        search: jest.fn().mockResolvedValue({ mode: "keyword", fellBack: false, hits: [] }),
    })
    const openers = mock<AttemptOpenerService>({ scores: jest.fn().mockResolvedValue([]) })
    const devices = mock<McpRelayDevices>({ devices: jest.fn().mockResolvedValue(setup.devices ?? []) })
    const feed = mock<McpRelayFeed>({
        runEvents: jest.fn().mockResolvedValue(setup.events ?? []),
        scenarioManifest: jest.fn().mockResolvedValue({
            body: { manifestId: "m-1", checks: [{ command: "starci-relay run signed" }] },
        }),
    })
    const options: McpConfig = { tokenLimit: 5, publicUrl: null, embed: null, qdrant: null, ...setup.options }
    const moduleRef = await Test.createTestingModule({
        providers: [
            McpTutorService,
            { provide: McpLabService, useValue: labs },
            { provide: LessonReadService, useValue: lessons },
            { provide: McpSourceService, useValue: source },
            { provide: McpVectorService, useValue: vectors },
            { provide: McpHarnessService, useValue: harness },
            { provide: AttemptOpenerService, useValue: openers },
            { provide: MCP_OPTIONS, useValue: options },
            { provide: MCP_RELAY_DEVICES, useValue: devices },
            { provide: MCP_RELAY_FEED, useValue: feed },
        ],
    }).compile()
    return { service: moduleRef.get(McpTutorService), lessons, source, vectors, harness, openers, devices, feed }
}

/** The answer as a lesson of the older store; a lab fails the test. */
const lessonOnly = (answer: McpLessonAnswer): McpLesson => {
    if (!("scenarios" in answer)) throw new McpError({ code: McpErrorCode.ScenarioUnknown })
    return answer
}

const PREMIUM_REQUIRED = { code: McpErrorCode.PremiumRequired }

describe("McpTutorService connect info and lesson text", () => {
    it("shows a relative endpoint when no public address is declared", async () => {
        const { service } = await buildTutor()
        await expect(service.readConnectInfo()).resolves.toEqual({ endpoint: "/mcp", tokenLimit: 5 })
    })

    it("refuses a locked part of the lesson before reading anything else", async () => {
        const { service, openers } = await buildTutor()

        await expect(service.lesson("learner-1", "outbox", "en", "2-source")).rejects.toMatchObject(PREMIUM_REQUIRED)
        expect(openers.scores).not.toHaveBeenCalled()
    })

    it("releases opener keys only for solved questions and the hint only after the learner's own red run", async () => {
        const { service, openers, lessons, feed } = await buildTutor({
            events: [
                eventOf({ kind: "check.result", checkId: "dup", passed: false }),
                eventOf({ kind: "check.result", checkId: "dup", passed: true }),
                eventOf({ kind: "log", checkId: "other" }),
            ],
        })
        jest.mocked(openers.scores).mockResolvedValue([
            {
                lessonId: "outbox",
                answered: 2,
                firstCorrect: 1,
                latestCorrect: 1,
                solved: 1,
                isPassed: false,
                questions: [
                    { activityId: "opener.q1", firstCorrect: false, latestCorrect: true, isSolved: true, attempts: 2 },
                    {
                        activityId: "opener.q2",
                        firstCorrect: false,
                        latestCorrect: false,
                        isSolved: false,
                        attempts: 1,
                    },
                ],
            },
        ])

        const lesson = lessonOnly(await service.lesson("learner-1", "outbox", "en", null))

        expect(openers.scores).toHaveBeenCalledWith({ learnerId: "learner-1", lessonIds: ["outbox"] })
        expect(lessons.openerAnswers).toHaveBeenCalledWith({ id: "outbox", locale: "en", activityIds: ["opener.q1"] })
        expect(feed.runEvents).toHaveBeenCalledWith("learner-1", "lesson:outbox")
        expect(lesson.scenarios[0]?.hint).toBe("HINT")
    })

    it("reads neither scores nor runs for the apply part alone", async () => {
        const { service, openers, feed } = await buildTutor()

        const lesson = lessonOnly(await service.lesson("learner-1", "outbox", "en", "4-apply"))

        expect(openers.scores).not.toHaveBeenCalled()
        expect(feed.runEvents).not.toHaveBeenCalled()
        expect(lesson.challenges.map((challenge) => challenge.id)).toEqual(["easy"])
    })

    it("hides the hint of a scenario whose first relayed result is green", async () => {
        const { service } = await buildTutor({
            events: [eventOf({ kind: "check.result", checkId: "dup", passed: true })],
        })

        const lesson = lessonOnly(await service.lesson("learner-1", "outbox", "en", "3-scenarios"))
        expect(lesson.scenarios[0]?.hint).toBeNull()
    })
})

describe("McpTutorService sections", () => {
    it("answers a readable section by number and refuses a locked or missing one", async () => {
        const { service } = await buildTutor()

        await expect(service.section("learner-1", "outbox", 1, "en")).resolves.toEqual({
            n: 1,
            id: "1-essential",
            phase: "explain",
            title: "Essence",
            locked: false,
            body: "# Essence\n\nSend once with an outbox.",
        })
        await expect(service.section("learner-1", "outbox", 2, "en")).rejects.toMatchObject(PREMIUM_REQUIRED)
        await expect(service.section("learner-1", "outbox", 9, "en")).rejects.toMatchObject(PREMIUM_REQUIRED)
    })
})

describe("McpTutorService source and search", () => {
    it("refuses the source of a lesson whose source part is locked", async () => {
        const { service, source } = await buildTutor()

        await expect(service.readFile("learner-1", "outbox", "src/claim.ts")).rejects.toMatchObject(PREMIUM_REQUIRED)
        await expect(service.listFiles("learner-1", "outbox")).rejects.toMatchObject(PREMIUM_REQUIRED)
        expect(source.read).not.toHaveBeenCalled()
    })

    it("reads and lists the source once the part is open", async () => {
        const essential = { ...essentialFixture(), lockedParts: [] }
        const { service, source } = await buildTutor({ view: viewOf({ essential }) })

        await expect(service.readFile("learner-1", "outbox", "src/claim.ts", 1, 5)).resolves.toEqual({
            path: "src/claim.ts",
        })
        await expect(service.listFiles("learner-1", "outbox")).resolves.toEqual({ files: [] })
        expect(source.read).toHaveBeenCalledWith("outbox", "src/claim.ts", 1, 5)
    })

    it("asks Premium of a lesson without the four parts", async () => {
        const { service } = await buildTutor({ view: viewOf({ essential: null, isPremium: false }) })
        await expect(service.listFiles("learner-1", "outbox")).rejects.toMatchObject(PREMIUM_REQUIRED)

        const premium = await buildTutor({ view: viewOf({ essential: null, isPremium: true }) })
        await expect(premium.service.listFiles("learner-1", "outbox")).resolves.toEqual({ files: [] })
    })
})

describe("McpTutorService search", () => {
    it("searches code semantically when asked and configured, and by keyword otherwise", async () => {
        const open = viewOf({ essential: { ...essentialFixture(), lockedParts: [] } })
        const hit = { path: "src/claim.ts", line: 9, text: "claim", score: 0.9 }
        const semantic = await buildTutor({
            view: open,
            vectors: { isConfigured: true, search: jest.fn().mockResolvedValue([hit]) },
        })
        await expect(semantic.service.searchCode("learner-1", "outbox", "claim", true)).resolves.toEqual({
            mode: "semantic",
            fellBack: false,
            hits: [hit],
        })
        expect(semantic.vectors.search).toHaveBeenCalledWith(
            { scope: { kind: "code", sourceId: "outbox", locale: "und" }, access: "premium", readable: ["premium"] },
            [],
            "claim",
        )

        const down = await buildTutor({
            view: open,
            vectors: { isConfigured: true, search: jest.fn().mockResolvedValue(null) },
        })
        await expect(down.service.searchCode("learner-1", "outbox", "claim", true)).resolves.toMatchObject({
            mode: "keyword",
            fellBack: true,
        })
        await expect(down.service.searchCode("learner-1", "outbox", "claim", false)).resolves.toMatchObject({
            mode: "keyword",
            fellBack: false,
        })
        expect(down.source.keywordSearch).toHaveBeenCalledWith("outbox", "claim")
    })

    it("searches the lesson with the reader's access and falls back to keywords over readable text", async () => {
        const search = jest.fn().mockResolvedValue([{ path: "section/1", line: 1, text: "Send", score: 1 }])
        const free = await buildTutor({ view: viewOf({ isPremium: false }), vectors: { isConfigured: true, search } })
        await expect(free.service.searchLesson("learner-1", "outbox", "en", "once", true)).resolves.toMatchObject({
            mode: "semantic",
        })
        expect(search).toHaveBeenCalledWith(
            { scope: { kind: "lesson", sourceId: "outbox", locale: "en" }, access: "free", readable: ["free"] },
            expect.any(Array),
            "once",
        )

        const keyword = await buildTutor()
        const result = await keyword.service.searchLesson("learner-1", "outbox", "en", "outbox", true)
        expect(result.mode).toBe("keyword")
        expect(result.fellBack).toBe(true)
        expect(result.hits.length).toBeGreaterThan(0)
    })

    it("hands a harness search to the harness service", async () => {
        const { service, harness } = await buildTutor()
        await service.searchHarness("vi", "hook", true)
        expect(harness.search).toHaveBeenCalledWith("vi", "hook", true)
    })
})

describe("McpTutorService scenarios and runs", () => {
    it("lists the public scenarios and only the invariants this learner revealed, hiding an unreadable place", async () => {
        const { service } = await buildTutor({
            events: [eventOf({ kind: "check.result", checkId: "dup", passed: false })],
        })

        await expect(service.scenarios("learner-1", "outbox")).resolves.toEqual(CATALOG.scenarios)
        await expect(service.invariants("learner-1", "outbox")).resolves.toEqual([
            { id: "open", name: "Open", statement: "Always open", where: "src/claim.ts:9" },
            { id: "one-effect", name: "Once", statement: "One effect", where: null },
        ])
    })

    it("reveals only the open invariants with no relay bound", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [
                McpTutorService,
                McpLabService,
                {
                    provide: LessonReadService,
                    useValue: mock<LessonReadService>({ find: jest.fn().mockResolvedValue(viewOf()) }),
                },
                {
                    provide: McpSourceService,
                    useValue: mock<McpSourceService>({ catalog: jest.fn().mockResolvedValue(CATALOG) }),
                },
                { provide: McpVectorService, useValue: mock<McpVectorService>() },
                { provide: McpHarnessService, useValue: mock<McpHarnessService>() },
                { provide: AttemptOpenerService, useValue: mock<AttemptOpenerService>() },
                { provide: MCP_OPTIONS, useValue: { tokenLimit: 5, publicUrl: null, embed: null, qdrant: null } },
            ],
        }).compile()
        const service = moduleRef.get(McpTutorService)

        expect((await service.invariants("learner-1", "outbox")).map((invariant) => invariant.id)).toEqual(["open"])
        await expect(service.myRuns("learner-1", "outbox")).resolves.toEqual([])
    })

    it("groups the learner's runs of known scenarios with the result and the log in time order", async () => {
        const { service } = await buildTutor({
            events: [
                eventOf({ runId: "run-2", kind: "check.result", passed: true, exitCode: 0, commit: "c2", at: "t2" }),
                eventOf({ runId: "run-1", kind: "log", text: "second", at: "t1b" }),
                eventOf({ runId: "run-1", kind: "check.result", passed: false, exitCode: 1, commit: "c1", at: "t1a" }),
                eventOf({ runId: "run-1", kind: "log", text: "first", at: "t1" }),
                eventOf({ runId: "run-3", checkId: "hidden", kind: "log", text: "secret" }),
            ],
        })

        await expect(service.myRuns("learner-1", "outbox")).resolves.toEqual([
            { runId: "run-2", scenario: "dup", passed: true, exitCode: 0, commit: "c2", at: "t2", log: null },
            {
                runId: "run-1",
                scenario: "dup",
                passed: false,
                exitCode: 1,
                commit: "c1",
                at: "t1b",
                log: "first\nsecond",
            },
        ])
    })
})

describe("McpTutorService run requests", () => {
    it("refuses an unknown scenario or a guard it does not have", async () => {
        const { service } = await buildTutor()

        await expect(service.requestRun("learner-1", "outbox", "nope", [])).rejects.toMatchObject({
            code: McpErrorCode.ScenarioUnknown,
        })
        await expect(service.requestRun("learner-1", "outbox", "dup", ["other"])).rejects.toMatchObject({
            code: McpErrorCode.ScenarioUnknown,
        })
    })

    it("answers the command to run by hand when no device is online", async () => {
        const { service, feed } = await buildTutor({ devices: [{ id: "d1", name: "laptop", online: false }] })

        await expect(service.requestRun("learner-1", "outbox", "dup", ["key"])).resolves.toEqual({
            delivered: false,
            device: null,
            command: "starci-relay run outbox --scenario dup --guard key=off",
            manifestId: null,
        })
        expect(feed.scenarioManifest).not.toHaveBeenCalled()
    })

    it("sends a signed manifest to the learner's online device", async () => {
        const { service, feed } = await buildTutor({
            devices: [
                { id: "d1", name: "old", online: false },
                { id: "d2", name: "laptop", online: true },
            ],
        })

        await expect(service.requestRun("learner-1", "outbox", "dup", [])).resolves.toEqual({
            delivered: true,
            device: "laptop",
            command: "starci-relay run signed",
            manifestId: "m-1",
        })
        expect(feed.scenarioManifest).toHaveBeenCalledWith(
            { learnerId: "learner-1", deviceId: "d2" },
            { lessonId: "outbox", scenarioId: "dup", guardsOff: [] },
        )
    })
})

const LAB: McpLab = {
    id: "saga",
    version: "v1",
    locale: "en",
    title: "A lost refund",
    description: "Where did the money go?",
    outcomes: ["Give the money back"],
    learnerFile: "checkout.ts",
    services: [],
    invariants: [],
    currentCaseId: "u1",
    cases: [],
    sections: [{ n: 1, id: "opening", title: "A lost refund", body: "# A lost refund\n\nThe wallet is short." }],
}
const withLab = () =>
    buildTutor({
        labs: {
            has: jest.fn().mockResolvedValue(true),
            lab: jest.fn().mockResolvedValue(LAB),
            scenarios: jest.fn().mockResolvedValue([
                {
                    id: "u1",
                    title: "Refund",
                    fault: "",
                    invariant: null,
                    guards: [],
                    command: "starci-relay case run u1",
                },
            ]),
        },
    })

describe("McpTutorService for a lesson with a live lab", () => {
    it("reads the lab and never the older lesson store", async () => {
        const { service, lessons } = await withLab()

        await expect(service.lesson("learner-1", "saga", "en", null)).resolves.toBe(LAB)
        await expect(service.outline("learner-1", "saga", "en")).resolves.toMatchObject({
            title: "A lost refund",
            sections: [{ n: 1, id: "opening", locked: false }],
            isPremium: null,
        })
        await expect(service.section("learner-1", "saga", 1, "en")).resolves.toMatchObject({
            body: LAB.sections[0]?.body,
        })
        expect(lessons.find).not.toHaveBeenCalled()
    })

    it("finds a page by keywords and says it fell back when semantic was asked", async () => {
        const { service } = await withLab()

        await expect(service.searchLesson("learner-1", "saga", "en", "wallet", true)).resolves.toMatchObject({
            mode: "keyword",
            fellBack: true,
            hits: [{ path: "section/1", line: 3 }],
        })
    })

    it("answers a run request with the command of the case, and refuses a case the lab does not have", async () => {
        const { service, feed } = await withLab()

        await expect(service.requestRun("learner-1", "saga", "u1", [])).resolves.toEqual({
            delivered: false,
            device: null,
            command: "starci-relay case run u1",
            manifestId: null,
        })
        await expect(service.requestRun("learner-1", "saga", "u9", [])).rejects.toMatchObject({
            code: McpErrorCode.ScenarioUnknown,
        })
        expect(feed.scenarioManifest).not.toHaveBeenCalled()
    })

    it("refuses a page the lab does not have", async () => {
        const { service } = await withLab()

        await expect(service.section("learner-1", "saga", 9, "en")).rejects.toMatchObject({
            code: McpErrorCode.SectionUnknown,
        })
    })
})
