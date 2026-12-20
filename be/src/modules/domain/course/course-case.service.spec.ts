import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import type { MockOf } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { FindOneOptions, ObjectLiteral } from "typeorm"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import type { CaseHintEvent, CaseResetEvent, CaseResultEvent, CaseTraceEvent } from "@modules/platform/relay-protocol"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { CourseCaseService } from "./course-case.service"
import { CourseLabService } from "./course-lab.service"
import { labRecordFixture } from "./course-case-view.policy.spec"
import { courseLabCheckOf } from "./course-lab-record.policy"
import { CourseCaseMarkEntity } from "./persistence/entities/course-case-mark.entity"
import { CourseCaseRunEntity } from "./persistence/entities/course-case-run.entity"
import { CourseCaseTraceEntity } from "./persistence/entities/course-case-trace.entity"

const NOW = "2026-11-25T02:00:00.000Z"
const LEARNER = "b8099f0e-58c7-4685-8292-f3a49ec994b1"
const LESSON = "saga-compensation"
const EVENT = "0c9a2b1e-9a2c-4b6e-8f1a-2b3c4d5e6f70"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'

const checked = courseLabCheckOf(LESSON, labRecordFixture())
if (!checked.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
const LAB = { version: "abc123def456", record: checked.record }

const markRow = (
    caseId: string,
    hintsOpened: number,
    everGreen: boolean,
    extra: Partial<CourseCaseMarkEntity> = {},
): CourseCaseMarkEntity =>
    Object.assign(new CourseCaseMarkEntity(), {
        learnerId: LEARNER,
        lessonId: LESSON,
        caseId,
        hintsOpened,
        everGreen,
        solutionOpened: false,
        predictedOption: null,
        predictedAt: null,
        hintOpenedAt: null,
        assisted: false,
        lastResetAt: null,
        stashedBranch: null,
        updatedAt: new Date(NOW),
        ...extra,
    })

const runRow = (
    caseId: string,
    status: string,
    extra: Partial<CourseCaseRunEntity> = {},
): CourseCaseRunEntity =>
    Object.assign(new CourseCaseRunEntity(), {
        learnerId: LEARNER,
        lessonId: LESSON,
        caseId,
        kind: "happy",
        status,
        ranAt: new Date(NOW),
        createdAt: new Date(NOW),
        durationMs: 700,
        learnerCommit: "d".repeat(40),
        chaos: {},
        upTo: [],
        failed: null,
        eventId: EVENT,
        ...extra,
    })

const traceRow = (ranAt: string, events: ReadonlyArray<Record<string, unknown>>): CourseCaseTraceEntity =>
    Object.assign(new CourseCaseTraceEntity(), {
        learnerId: LEARNER,
        lessonId: LESSON,
        caseId: "h1",
        ranAt: new Date(ranAt),
        events: [...events],
        updatedAt: new Date(NOW),
    })

const greenThroughHappy = (): Array<CourseCaseMarkEntity> => [markRow("h1", 0, true), markRow("h2", 0, true)]

interface WorldData {
    readonly marks?: ReadonlyArray<CourseCaseMarkEntity>
    readonly runs?: ReadonlyArray<CourseCaseRunEntity>
    readonly existingRun?: CourseCaseRunEntity | null
    readonly trace?: CourseCaseTraceEntity | null
}

interface World {
    readonly service: CourseCaseService
    readonly labs: MockOf<CourseLabService>
    readonly save: jest.Mock
    readonly upsert: jest.Mock
}

const findCaseIdOf = (options: FindOneOptions<ObjectLiteral> | undefined): string | undefined => {
    const where = options?.where
    if (where === undefined || Array.isArray(where)) return undefined
    const id: unknown = where["caseId"]
    return typeof id === "string" ? id : undefined
}

const world = async (data: WorldData = {}): Promise<World> => {
    const marks = [...(data.marks ?? [])]
    const runs = [...(data.runs ?? [])]
    const em = mockEntityManager({
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
    })
    em.find.mockImplementation((entity: unknown) => {
        if (entity === CourseCaseMarkEntity) return Promise.resolve(marks)
        if (entity === CourseCaseRunEntity) return Promise.resolve(runs)
        return Promise.resolve([])
    })
    em.findOne.mockImplementation((entity: unknown, options?: FindOneOptions<ObjectLiteral>) => {
        if (entity === CourseCaseMarkEntity) {
            const target = findCaseIdOf(options)
            return Promise.resolve(marks.find((item) => item.caseId === target) ?? null)
        }
        if (entity === CourseCaseRunEntity) return Promise.resolve(data.existingRun ?? null)
        if (entity === CourseCaseTraceEntity) return Promise.resolve(data.trace ?? null)
        return Promise.resolve(null)
    })
    em.save.mockResolvedValue(undefined)
    em.upsert.mockResolvedValue({ identifiers: [], generatedMaps: [], raw: [] })
    const tx = fakeTransaction(em)
    const labs = mock<CourseLabService>()
    labs.readable.mockResolvedValue(LAB)
    labs.live.mockResolvedValue(LAB)
    const moduleRef = await Test.createTestingModule({
        providers: [
            CourseCaseService,
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: CourseLabService, useValue: labs },
        ],
    }).compile()
    return { service: moduleRef.get(CourseCaseService), labs, save: em.save, upsert: em.upsert }
}

const resultOf = (over: Partial<CaseResultEvent> = {}): CaseResultEvent => ({
    type: "case.result",
    lessonId: LESSON,
    caseId: "h1",
    kind: "happy",
    status: "green",
    ranAt: NOW,
    durationMs: 800,
    learnerCommit: "c".repeat(40),
    chaos: {},
    upTo: [{ caseId: "h1", status: "green" }],
    ...over,
})

const traceOf = (over: Partial<CaseTraceEvent> = {}): CaseTraceEvent => ({
    type: "case.trace",
    lessonId: LESSON,
    caseId: "h1",
    ranAt: NOW,
    events: [
        { atMs: 0, service: "frontend", kind: "request", text: "POST /checkout -> orders", amount: 1_200_000 },
        { atMs: 126, service: "check", kind: "db", text: "wallet remaining 3800000, expected 5000000", failed: true },
    ],
    ...over,
})

describe("CourseCaseService cases", () => {
    it("reads the lab as the learner may, then answers the cases with their newest runs", async () => {
        const { service, labs } = await world({
            marks: [markRow("h1", 0, true)],
            runs: [
                runRow("h1", "red", {
                    failed: { invariant: "order-cancelled", message: "still pending", expected: "cancelled" },
                }),
            ],
        })

        const view = await service.cases(LEARNER, LESSON)

        expect(labs.readable).toHaveBeenCalledWith(LEARNER, LESSON)
        expect(view.currentCaseId).toBe("h2")
        expect(view.cases[0]).toMatchObject({
            caseId: "h1",
            status: "red",
            everGreen: true,
            diffAvailable: true,
            lastRun: {
                ranAt: NOW,
                durationMs: 700,
                failed: { invariant: "order-cancelled", message: "still pending", expected: "cancelled", actual: null },
            },
        })
        expect(view.cases[2]).toMatchObject({ caseId: "u1", status: "locked" })
    })

    it("does not answer a lab the learner may not read", async () => {
        const { service, labs } = await world()
        labs.readable.mockRejectedValue(new CourseError({ code: CourseErrorCode.PremiumRequired }))

        await expect(service.cases(LEARNER, LESSON)).rejects.toMatchObject({ code: CourseErrorCode.PremiumRequired })
    })
})

describe("CourseCaseService openHint", () => {
    it("opens level 1 on an open case, stores it, and answers its text in the asked locale", async () => {
        const { service, upsert } = await world({ marks: greenThroughHappy() })

        await expect(service.openHint(LEARNER, LESSON, "u1", 1, "en")).resolves.toEqual({
            caseId: "u1",
            level: 1,
            text: "hint 1",
        })
        expect(upsert).toHaveBeenCalledTimes(1)
    })

    it("opens level 2 only after level 1 and refuses skipping levels", async () => {
        const second = await world({ marks: [...greenThroughHappy(), markRow("u1", 1, false)] })
        await expect(second.service.openHint(LEARNER, LESSON, "u1", 2, "vi")).resolves.toMatchObject({
            level: 2,
            text: "hint 2 vi",
        })

        const skipped = await world({ marks: greenThroughHappy() })
        await expect(skipped.service.openHint(LEARNER, LESSON, "u1", 3, "vi")).rejects.toMatchObject({
            code: CourseErrorCode.HintOutOfOrder,
        })
        expect(skipped.upsert).not.toHaveBeenCalled()
    })

    it("answers an open level again without storing anything", async () => {
        const { service, upsert } = await world({ marks: [...greenThroughHappy(), markRow("u1", 2, false)] })

        await expect(service.openHint(LEARNER, LESSON, "u1", 1, "vi")).resolves.toMatchObject({ text: "hint 1 vi" })
        expect(upsert).not.toHaveBeenCalled()
    })

    it("refuses a locked case, an unknown case and a level the case does not have", async () => {
        const locked = await world({ marks: [markRow("h1", 0, true)] })
        await expect(locked.service.openHint(LEARNER, LESSON, "u1", 1, "vi")).rejects.toMatchObject({
            code: CourseErrorCode.CaseLocked,
        })
        expect(locked.upsert).not.toHaveBeenCalled()

        const unknown = await world()
        await expect(unknown.service.openHint(LEARNER, LESSON, "nope", 1, "vi")).rejects.toMatchObject({
            code: CourseErrorCode.CaseNotFound,
        })

        const open = await world({ marks: [...greenThroughHappy(), markRow("u1", 0, true)] })
        await expect(open.service.openHint(LEARNER, LESSON, "u2", 2, "vi")).rejects.toMatchObject({
            code: CourseErrorCode.HintNotFound,
        })
        await expect(open.service.openHint(LEARNER, LESSON, "h2", 1, "vi")).rejects.toMatchObject({
            code: CourseErrorCode.HintNotFound,
        })
    })
})

describe("CourseCaseService openSolution", () => {
    it("records the solution of an open case as opened and answers it revealed", async () => {
        const { service, upsert } = await world({ marks: greenThroughHappy() })

        await expect(service.openSolution(LEARNER, LESSON, "u1")).resolves.toEqual({ caseId: "u1", revealed: true })
        expect(upsert).toHaveBeenCalledTimes(1)
    })

    it("stores nothing again for a solution already opened", async () => {
        const { service, upsert } = await world({
            marks: [...greenThroughHappy(), markRow("u1", 0, false, { solutionOpened: true })],
        })

        await expect(service.openSolution(LEARNER, LESSON, "u1")).resolves.toEqual({ caseId: "u1", revealed: true })
        expect(upsert).not.toHaveBeenCalled()
    })

    it("refuses a locked case, an unknown case and a lab the learner may not read", async () => {
        const locked = await world({ marks: [markRow("h1", 0, true)] })
        await expect(locked.service.openSolution(LEARNER, LESSON, "u1")).rejects.toMatchObject({
            code: CourseErrorCode.CaseLocked,
        })

        const unknown = await world()
        await expect(unknown.service.openSolution(LEARNER, LESSON, "nope")).rejects.toMatchObject({
            code: CourseErrorCode.CaseNotFound,
        })

        const plan = await world()
        plan.labs.readable.mockRejectedValue(new CourseError({ code: CourseErrorCode.PremiumRequired }))
        await expect(plan.service.openSolution(LEARNER, LESSON, "u1")).rejects.toMatchObject({
            code: CourseErrorCode.PremiumRequired,
        })
    })
})

describe("CourseCaseService recordCaseResult", () => {
    it("stores a green run and marks an open case ever green", async () => {
        const { service, save, upsert } = await world()

        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf())).resolves.toEqual({ recorded: true })
        expect(save).toHaveBeenCalledTimes(1)
        expect(upsert).toHaveBeenCalledTimes(1)
    })

    it("stores a red run with its failure and marks nothing", async () => {
        const { service, save, upsert } = await world()
        const failed = {
            invariant: "order-cancelled",
            message: "still pending",
            expected: "cancelled",
            actual: "pending",
        }

        await service.recordCaseResult(LEARNER, EVENT, resultOf({ status: "red", failed }))

        expect(save).toHaveBeenCalledTimes(1)
        expect(upsert).not.toHaveBeenCalled()
    })

    it("changes nothing when the same client event comes again", async () => {
        const { service, save, upsert } = await world({ existingRun: runRow("h1", "green") })

        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf())).resolves.toEqual({ recorded: false })
        expect(save).not.toHaveBeenCalled()
        expect(upsert).not.toHaveBeenCalled()
    })

    it("keeps a green run of a locked case without unlocking the next one", async () => {
        const { service, save, upsert } = await world()

        await expect(
            service.recordCaseResult(
                LEARNER,
                EVENT,
                resultOf({ caseId: "u2", kind: "unhappy", upTo: [{ caseId: "u2", status: "green" }] }),
            ),
        ).resolves.toEqual({ recorded: true })
        expect(save).toHaveBeenCalledTimes(1)
        expect(upsert).not.toHaveBeenCalled()
    })
})

describe("CourseCaseService recordCaseResult validation", () => {
    it("records every case of upTo in the lab's order and stops unlocking after a red case", async () => {
        const { service, save, upsert } = await world()
        const upTo: CaseResultEvent["upTo"] = [
            { caseId: "h1", status: "green" },
            { caseId: "h2", status: "red" },
            { caseId: "u1", status: "green" },
        ]

        await service.recordCaseResult(LEARNER, EVENT, resultOf({ caseId: "u1", kind: "unhappy", upTo }))

        expect(save).toHaveBeenCalledTimes(3)
        expect(upsert).toHaveBeenCalledTimes(1)
    })

    it("refuses invalid upTo lists, unknown cases, wrong kind and missing labs", async () => {
        const { service, labs, save } = await world()

        await expect(
            service.recordCaseResult(
                LEARNER,
                EVENT,
                resultOf({
                    upTo: [
                        { caseId: "h1", status: "green" },
                        { caseId: "h2", status: "green" },
                    ],
                }),
            ),
        ).rejects.toMatchObject({ code: CourseErrorCode.PayloadInvalid })
        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf({ caseId: "nope" }))).rejects.toMatchObject({
            code: CourseErrorCode.PayloadInvalid,
        })
        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf({ kind: "unhappy" }))).rejects.toMatchObject({
            code: CourseErrorCode.PayloadInvalid,
        })
        labs.live.mockResolvedValue(null)
        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf())).rejects.toMatchObject({
            code: CourseErrorCode.LessonNotFound,
        })
        expect(save).not.toHaveBeenCalled()
    })
})

describe("CourseCaseService recordHint and recordReset", () => {
    const hint = (level: 1 | 2 | 3): CaseHintEvent => ({
        type: "case.hint",
        lessonId: LESSON,
        caseId: "u1",
        level,
        at: NOW,
    })

    const reset = (caseId: string): CaseResetEvent => ({
        type: "case.reset",
        lessonId: LESSON,
        caseId,
        stashedBranch: `saved-branch-${caseId}`,
        at: NOW,
    })

    it("records the next hint level and ignores an already-open level", async () => {
        const fresh = await world({ marks: greenThroughHappy() })
        await expect(fresh.service.recordHint(LEARNER, hint(1))).resolves.toEqual({ recorded: true })
        expect(fresh.upsert).toHaveBeenCalledTimes(1)

        const open = await world({ marks: [...greenThroughHappy(), markRow("u1", 1, false)] })
        await expect(open.service.recordHint(LEARNER, hint(1))).resolves.toEqual({ recorded: false })
        expect(open.upsert).not.toHaveBeenCalled()
    })

    it("gates level 2 until a run was stored after level 1 opened", async () => {
        const opened = new Date("2026-11-25T01:00:00.000Z")
        const hintedMark = markRow("u1", 1, false)
        hintedMark.hintOpenedAt = opened
        const hinted = [...greenThroughHappy(), hintedMark]

        const never = await world({ marks: hinted })
        await expect(never.service.openHint(LEARNER, LESSON, "u1", 2, "vi")).rejects.toMatchObject({
            code: CourseErrorCode.HintNeedsRun,
        })

        const recentRun = runRow("u1", "red")
        recentRun.createdAt = new Date("2026-11-25T01:05:00.000Z")
        const after = await world({ marks: hinted, runs: [recentRun] })
        await expect(after.service.openHint(LEARNER, LESSON, "u1", 2, "vi")).resolves.toMatchObject({
            level: 2,
            text: "hint 2 vi",
        })
    })

    it("records reset for an unhappy case with reference and refuses invalid resets", async () => {
        const { service, upsert } = await world()
        await expect(service.recordReset(LEARNER, reset("u1"))).resolves.toEqual({ recorded: true })
        expect(upsert).toHaveBeenCalledTimes(1)

        await expect(service.recordReset(LEARNER, reset("h2"))).rejects.toMatchObject({
            code: CourseErrorCode.PayloadInvalid,
        })
        await expect(service.recordReset(LEARNER, reset("nope"))).rejects.toMatchObject({
            code: CourseErrorCode.CaseNotFound,
        })
    })
})

describe("CourseCaseService timelines", () => {
    it("stores a timeline when none exists and skips when a newer run already holds the row", async () => {
        const fresh = await world({ trace: null })
        await expect(fresh.service.recordCaseTrace(LEARNER, traceOf())).resolves.toEqual({ recorded: true })
        expect(fresh.upsert).toHaveBeenCalledTimes(1)

        const newer = await world({ trace: traceRow("2026-11-25T03:00:00.000Z", []) })
        await expect(newer.service.recordCaseTrace(LEARNER, traceOf())).resolves.toEqual({ recorded: false })
        expect(newer.upsert).not.toHaveBeenCalled()
    })

    it("reads the stored timeline and answers null when none was uploaded", async () => {
        const stored = traceRow(NOW, [
            { atMs: 0, service: "frontend", kind: "request", text: "POST /checkout -> orders", amount: 1_200_000 },
            { atMs: 126, service: "check", kind: "db", text: "wallet wrong", failed: true },
        ])
        const { service, labs } = await world({ trace: stored })

        const view = await service.caseTrace(LEARNER, LESSON, "h1")
        expect(labs.readable).toHaveBeenCalledWith(LEARNER, LESSON)
        expect(view).toEqual({
            caseId: "h1",
            ranAt: NOW,
            events: [
                {
                    atMs: 0,
                    service: "frontend",
                    kind: "request",
                    text: "POST /checkout -> orders",
                    amount: 1_200_000,
                    status: null,
                    failed: false,
                },
                {
                    atMs: 126,
                    service: "check",
                    kind: "db",
                    text: "wallet wrong",
                    amount: null,
                    status: null,
                    failed: true,
                },
            ],
        })

        const empty = await world({ trace: null })
        await expect(empty.service.caseTrace(LEARNER, LESSON, "h1")).resolves.toBeNull()
    })
})
