import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { PRACTICE_LEARNER, PRACTICE_HIDDEN_MARK } from "@tests/fixtures/builders/practice.builder"
import { TWO_BYTE_LETTER } from "@tests/fixtures/i18n/practice-spec.messages"
import { JUDGE0_GATEWAY, Judge0Error, Judge0ErrorCode } from "@modules/integrations/judge0"
import type { Judge0CaseResult, Judge0Gateway } from "@modules/integrations/judge0"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER } from "@modules/platform/logging"
import type { Logger } from "@modules/platform/logging"
import { TIMER } from "@modules/platform/retry"
import type { Timer } from "@modules/platform/retry"
import { PracticeErrorCode } from "./errors/practice.error"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeSubmissionEntity } from "./persistence/entities/practice-submission.entity"
import { PracticeJudgeLanesService } from "./practice-judge-lanes.service"
import { PracticeSubmissionService } from "./practice-submission.service"
import { PRACTICE_STREAK, type PracticeStreakPort } from "./practice-streak.port"
import { PRACTICE_OPTIONS } from "./practice.decorators"
import { PracticeLogEvent } from "./practice.log-events"
import type { PracticeOptions } from "./practice.options"
import type { PracticeTestSummary } from "./practice.contracts"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const SUBMISSION = "sub-1"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'

const problemEntity = (): PracticeProblemVersionEntity =>
    Object.assign(new PracticeProblemVersionEntity(), {
        problemId: "sum-two",
        version: "v1",
        status: "published",
        patternId: "arrays",
        timeLimitMs: 2000,
        memoryLimitKb: 262144,
        examples: [{ input: "1 2", output: "3" }],
        tests: [
            { input: `1 1 ${PRACTICE_HIDDEN_MARK}`, output: "2" },
            { input: "2 2", output: "4" },
        ],
    })

interface StoredOverrides {
    readonly kind?: string
    readonly verdict?: string
    readonly totalCount?: number
    readonly failureCode?: string | null
}

const storedEntity = (overrides: StoredOverrides = {}): PracticeSubmissionEntity =>
    Object.assign(new PracticeSubmissionEntity(), {
        submissionId: SUBMISSION,
        learnerId: PRACTICE_LEARNER,
        problemId: "sum-two",
        problemVersion: "v1",
        language: "python",
        kind: overrides.kind ?? "submit",
        verdict: overrides.verdict ?? "queued",
        failureCode: overrides.failureCode ?? null,
        compileOutput: null,
        tests: [],
        passedCount: 0,
        totalCount: overrides.totalCount ?? 3,
        timeMs: null,
        memoryKb: null,
        createdAt: NOW,
    })

const passing = (overrides: Partial<Judge0CaseResult> = {}): Judge0CaseResult => ({
    status: "accepted",
    stdout: "3",
    stderr: "",
    compileOutput: "",
    timeMs: 20,
    memoryKb: 3000,
    ...overrides,
})

interface RateCounts {
    readonly recent: number
    readonly inFlight: number
}

interface Setup {
    readonly problem?: PracticeProblemVersionEntity | null
    readonly rate?: RateCounts
    readonly claimed?: boolean
    readonly options?: PracticeOptions
    readonly judge?: (gateway: jest.Mocked<Judge0Gateway>) => void
    readonly read?: PracticeSubmissionEntity | null
}

const build = async (setup: Setup = {}) => {
    const problem = setup.problem !== undefined ? setup.problem : problemEntity()
    const readRow = setup.read !== undefined ? setup.read : storedEntity({ verdict: "accepted" })
    const recentRows: Array<PracticeSubmissionEntity> = []
    for (let i = 0; i < (setup.rate?.inFlight ?? 0); i += 1) {
        recentRows.push(storedEntity({ verdict: "running" }))
    }
    for (let i = setup.rate?.inFlight ?? 0; i < (setup.rate?.recent ?? 0); i += 1) {
        recentRows.push(storedEntity({ verdict: "accepted" }))
    }
    const em = mockEntityManager({
        findOne: [
            [PracticeProblemVersionEntity, problem],
            [PracticeSubmissionEntity, readRow],
        ],
        find: [PracticeSubmissionEntity, recentRows],
        save: [PracticeSubmissionEntity, storedEntity()],
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
    })
    em.update.mockImplementation((_entity, criteria: unknown) => {
        const entries: Record<string, unknown> =
            typeof criteria === "object" && criteria !== null ? Object.fromEntries(Object.entries(criteria)) : {}
        const isClaim = entries["verdict"] === "queued"
        return Promise.resolve({ affected: isClaim && setup.claimed === false ? 0 : 1, raw: [], generatedMaps: [] })
    })
    const tx = fakeTransaction(em)
    const judge = mock<Judge0Gateway>()
    judge.run.mockResolvedValue([passing(), passing(), passing()])
    setup.judge?.(judge)
    const streak = mock<PracticeStreakPort>()
    streak.recordStreakAction.mockResolvedValue(undefined)
    const timer = mock<Timer>()
    const cancel = jest.fn()
    timer.schedule.mockReturnValue(cancel)
    const logger = mock<Logger>()
    const options: PracticeOptions = { ...setup.options }
    const moduleRef = await Test.createTestingModule({
        providers: [
            PracticeSubmissionService,
            PracticeJudgeLanesService,
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: TIMER, useValue: timer },
            { provide: LOGGER, useValue: logger },
            { provide: JUDGE0_GATEWAY, useValue: judge },
            { provide: PRACTICE_STREAK, useValue: streak },
            { provide: PRACTICE_OPTIONS, useValue: options },
        ],
    }).compile()
    return { service: moduleRef.get(PracticeSubmissionService), em, tx, judge, streak, timer, cancel, logger }
}

interface SolveOverrides {
    readonly source?: string
    readonly language?: string
    readonly slug?: string
}

const params = (overrides: SolveOverrides = {}) => ({
    learnerId: PRACTICE_LEARNER,
    slug: "sum-two",
    language: "python",
    source: "print(1)",
    ...overrides,
})

interface CompletionPayload {
    readonly verdict?: string | undefined
    readonly passedCount?: number | undefined
    readonly totalCount?: number | undefined
    readonly timeMs?: number | null | undefined
    readonly memoryKb?: number | null | undefined
    readonly failureCode?: string | null | undefined
    readonly tests?: ReadonlyArray<PracticeTestSummary> | undefined
}

const completionPayload = (em: Awaited<ReturnType<typeof build>>["em"]): CompletionPayload => {
    const call = em.update.mock.calls.find((entry) => {
        const payload = entry[2]
        return typeof payload === "object" && payload !== null && "passedCount" in payload
    })
    const value: unknown = call?.[2]
    if (typeof value !== "object" || value === null) return {}
    const out: Record<string, unknown> = Object.fromEntries(Object.entries(value))
    return {
        verdict: typeof out["verdict"] === "string" ? out["verdict"] : undefined,
        passedCount: typeof out["passedCount"] === "number" ? out["passedCount"] : undefined,
        totalCount: typeof out["totalCount"] === "number" ? out["totalCount"] : undefined,
        timeMs: typeof out["timeMs"] === "number" || out["timeMs"] === null ? out["timeMs"] : undefined,
        memoryKb: typeof out["memoryKb"] === "number" || out["memoryKb"] === null ? out["memoryKb"] : undefined,
        failureCode:
            typeof out["failureCode"] === "string" || out["failureCode"] === null ? out["failureCode"] : undefined,
        tests: Array.isArray(out["tests"]) ? out["tests"].filter(isTestSummary) : undefined,
    }
}

const isTestSummary = (value: unknown): value is PracticeTestSummary =>
    typeof value === "object" && value !== null && "passed" in value && "status" in value

describe("PracticeSubmissionService submit", () => {
    it("judges the example and every hidden test, stores the verdict and answers the stored submission", async () => {
        const { service, em, judge, tx } = await build()

        const view = await service.submit(params())

        expect(view).toMatchObject({ id: SUBMISSION, verdict: "accepted", kind: "submit" })
        expect(judge.run).toHaveBeenCalledWith({
            correlationId: SUBMISSION,
            language: "python",
            source: "print(1)",
            cases: [
                { stdin: "1 2", expectedOutput: "3" },
                { stdin: `1 1 ${PRACTICE_HIDDEN_MARK}`, expectedOutput: "2" },
                { stdin: "2 2", expectedOutput: "4" },
            ],
            cpuTimeLimitMs: 2000,
            memoryLimitKb: 262144,
        })
        expect(completionPayload(em)).toMatchObject({
            verdict: "accepted",
            passedCount: 3,
            totalCount: 3,
            timeMs: 20,
            memoryKb: 3000,
        })
        expect(tx.commits).toBe(1)
    })

    it("stores the rows of a submit with the total of the example plus the hidden tests", async () => {
        const { service, em } = await build()

        await service.submit(params({ language: "PYTHON" }))

        expect(em.save).toHaveBeenCalledWith(
            PracticeSubmissionEntity,
            expect.objectContaining({
                learnerId: PRACTICE_LEARNER,
                problemId: "sum-two",
                language: "python",
                kind: "submit",
                totalCount: 3,
            }),
        )
    })

    it("keeps no hidden test in the summaries it stores", async () => {
        const { service, em } = await build()

        await service.submit(params())

        const done = completionPayload(em)
        expect(JSON.stringify(done.tests)).not.toContain(PRACTICE_HIDDEN_MARK)
        expect(done.tests).toHaveLength(3)
        expect(done.tests?.every((test) => test.example === null)).toBe(true)
    })
})

describe("PracticeSubmissionService submit and the streak", () => {
    it("announces a graded submit to the streak once, under the submission id", async () => {
        const { service, streak } = await build()

        await service.submit(params())

        expect(streak.recordStreakAction).toHaveBeenCalledTimes(1)
        expect(streak.recordStreakAction).toHaveBeenCalledWith({
            learnerId: PRACTICE_LEARNER,
            shard: "practice",
            action: "graded-attempt",
            actionId: SUBMISSION,
            sourceRef: "practice/sum-two",
            at: NOW,
        })
    })

    it("announces a wrong answer too, since the judge graded it", async () => {
        const { service, streak, em } = await build({
            judge: (judge) => judge.run.mockResolvedValue([passing(), passing({ status: "wrong-answer" }), passing()]),
        })

        await service.submit(params())

        expect(completionPayload(em)).toMatchObject({ verdict: "wrong-answer", passedCount: 2 })
        expect(streak.recordStreakAction).toHaveBeenCalledTimes(1)
    })

    it("keeps the grading when the streak refuses and logs the refusal", async () => {
        const { service, streak, logger, em } = await build()
        streak.recordStreakAction.mockRejectedValue(new Error("streak down"))

        await expect(service.submit(params())).resolves.toMatchObject({ verdict: "accepted" })

        expect(logger.error).toHaveBeenCalledWith(PracticeLogEvent.StreakFailed, expect.any(Error), {
            submissionId: SUBMISSION,
        })
        expect(completionPayload(em).verdict).toBe("accepted")
    })

    it("does not announce an internal error of the judge, and stores the stable code", async () => {
        const { service, streak, em, logger } = await build({
            judge: (judge) => judge.run.mockRejectedValue(new Judge0Error({ code: Judge0ErrorCode.Unavailable })),
        })

        await service.submit(params())

        expect(completionPayload(em)).toMatchObject({
            verdict: "internal-error",
            failureCode: Judge0ErrorCode.Unavailable,
        })
        expect(streak.recordStreakAction).not.toHaveBeenCalled()
        expect(logger.error).toHaveBeenCalledWith(PracticeLogEvent.JudgingFailed, expect.any(Judge0Error), {
            submissionId: SUBMISSION,
            code: Judge0ErrorCode.Unavailable,
        })
    })

    it("stores a generic failure code when the judge failed for a reason it did not name", async () => {
        const { service, em } = await build({ judge: (judge) => judge.run.mockRejectedValue(new Error("boom")) })

        await service.submit(params())

        expect(completionPayload(em).failureCode).toBe("PRACTICE_JUDGING_FAILED")
    })
})

describe("PracticeSubmissionService submit and the wait", () => {
    it("does not judge a submission another worker already claimed", async () => {
        const { service, judge, streak } = await build({ claimed: false })

        await service.submit(params())

        expect(judge.run).not.toHaveBeenCalled()
        expect(streak.recordStreakAction).not.toHaveBeenCalled()
    })

    it("answers the submission still running when the wait deadline passes first", async () => {
        const { service, timer, cancel } = await build({
            judge: (judge) => judge.run.mockReturnValue(new Promise(() => undefined)),
            read: storedEntity({ verdict: "running" }),
        })
        timer.schedule.mockImplementation((work) => {
            void work()
            return cancel
        })

        await expect(service.submit(params())).resolves.toMatchObject({ verdict: "running" })

        expect(cancel).toHaveBeenCalled()
    })

    it("waits for the verdict no longer than the app's wait time", async () => {
        const { service, timer } = await build({ options: { waitMs: 1234 } })

        await service.submit(params())

        expect(timer.schedule).toHaveBeenCalledWith(expect.any(Function), 1234)
    })
})

describe("PracticeSubmissionService run", () => {
    it("judges the public example only, shows what the program printed and never announces the streak", async () => {
        const { service, judge, streak, em } = await build({
            judge: (gateway) => gateway.run.mockResolvedValue([passing({ stdout: "3\n" })]),
            read: storedEntity({ kind: "run", verdict: "accepted", totalCount: 1 }),
        })

        const view = await service.run(params())

        expect(view.kind).toBe("run")
        expect(judge.run).toHaveBeenCalledWith(
            expect.objectContaining({ cases: [{ stdin: "1 2", expectedOutput: "3" }] }),
        )
        expect(em.save).toHaveBeenCalledWith(
            PracticeSubmissionEntity,
            expect.objectContaining({ kind: "run", totalCount: 1 }),
        )
        expect(completionPayload(em).tests?.[0]?.example).toEqual({ input: "1 2", expected: "3", actual: "3\n" })
        expect(streak.recordStreakAction).not.toHaveBeenCalled()
    })
})

describe("PracticeSubmissionService refusals", () => {
    it("refuses a language the problems have no starter code for", async () => {
        const { service, em } = await build()

        await expect(service.submit(params({ language: "cobol" }))).rejects.toMatchObject({
            code: PracticeErrorCode.LanguageUnsupported,
        })

        expect(em.findOne).not.toHaveBeenCalled()
    })

    it("refuses an empty source", async () => {
        const { service } = await build()

        await expect(service.run(params({ source: "  \n" }))).rejects.toMatchObject({
            code: PracticeErrorCode.SourceEmpty,
        })
    })

    it("refuses a source larger than the app allows, counted in bytes", async () => {
        const { service } = await build({ options: { maxSourceBytes: 4 } })

        await expect(service.run(params({ source: TWO_BYTE_LETTER.repeat(3) }))).rejects.toMatchObject({
            code: PracticeErrorCode.SourceTooLarge,
        })
        await expect(service.run(params({ source: TWO_BYTE_LETTER.repeat(2) }))).resolves.toBeDefined()
    })

    it("refuses an unknown problem", async () => {
        const { service } = await build({ problem: null })

        await expect(service.submit(params())).rejects.toMatchObject({ code: PracticeErrorCode.ProblemNotFound })
    })

    it("judges a submit of any problem for any signed-in learner", async () => {
        const { service, judge } = await build()

        await expect(service.submit(params())).resolves.toBeDefined()

        expect(judge.run).toHaveBeenCalled()
    })
})

describe("PracticeSubmissionService rate limit", () => {
    it("refuses a learner who already has a submission in flight and stores nothing", async () => {
        const { service, em, tx, judge } = await build({ rate: { recent: 1, inFlight: 1 } })

        await expect(service.submit(params())).rejects.toMatchObject({ code: PracticeErrorCode.RateLimited })

        expect(em.query).toHaveBeenCalledWith(HASH_SQL, [PRACTICE_LEARNER, 0])
        expect(em.save).not.toHaveBeenCalled()
        expect(tx.rollbacks).toBe(1)
        expect(judge.run).not.toHaveBeenCalled()
    })

    it("refuses a learner who sent the allowed number in the last minute", async () => {
        const { service } = await build({ rate: { recent: 10, inFlight: 0 } })

        await expect(service.submit(params())).rejects.toMatchObject({ code: PracticeErrorCode.RateLimited })
    })

    it("lets a learner send up to one less than the allowed number", async () => {
        const { service } = await build({ rate: { recent: 9, inFlight: 0 } })

        await expect(service.submit(params())).resolves.toBeDefined()
    })

    it("holds the limit the app names", async () => {
        const { service } = await build({ rate: { recent: 2, inFlight: 0 }, options: { submissionsPerMinute: 2 } })

        await expect(service.submit(params())).rejects.toMatchObject({ code: PracticeErrorCode.RateLimited })
    })
})

describe("PracticeSubmissionService read", () => {
    it("gives up a submission that stayed in flight too long, then answers the learner's own submission", async () => {
        const { service } = await build({ read: storedEntity({ verdict: "internal-error", failureCode: "X" }) })

        await expect(service.read(PRACTICE_LEARNER, SUBMISSION)).resolves.toMatchObject({
            id: SUBMISSION,
            verdict: "internal-error",
            failureCode: "X",
        })
    })

    it("refuses a submission the learner does not own", async () => {
        const { service } = await build({ read: null })

        await expect(service.read(PRACTICE_LEARNER, "other")).rejects.toMatchObject({
            code: PracticeErrorCode.SubmissionNotFound,
        })
    })
})
