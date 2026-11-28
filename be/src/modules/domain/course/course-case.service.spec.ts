import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import type { FakeTransaction, MockOf } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CLOCK } from "@modules/platform/clock"
import { PRIMARY_ENTITY_MANAGER } from "@modules/platform/database"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { CourseCaseService } from "./course-case.service"
import { CourseLabService } from "./course-lab.service"
import { caseRunEventIdOf } from "./course-case.policy"
import type { CaseHintEvent, CaseResetEvent, CaseResultEvent, CaseTraceEvent } from "@modules/platform/relay-protocol"
import { labRecordFixture } from "./course-lab.testing"
import { courseLabCheckOf } from "./course-lab-record.policy"
import {
    INSERT_CASE_RUN,
    LOCK_COURSE_LAB,
    MARK_CASE_GREEN,
    MARK_CASE_HINT,
    MARK_CASE_PREDICTION,
    MARK_CASE_RESET,
    MARK_CASE_SOLUTION,
    SELECT_CASE_MARKS,
    SELECT_CASE_TRACE,
    SELECT_LATEST_CASE_RUNS,
    UPSERT_CASE_TRACE,
} from "./persistence/course.sql"

const NOW = "2026-11-25T02:00:00.000Z"
const LEARNER = "b8099f0e-58c7-4685-8292-f3a49ec994b1"
const LESSON = "saga-compensation"
const EVENT = "0c9a2b1e-9a2c-4b6e-8f1a-2b3c4d5e6f70"

const checked = courseLabCheckOf(LESSON, labRecordFixture())
if (!checked.ok) throw new Error(checked.refusal)
const LAB = { version: "abc123def456", record: checked.record }

const marks = (...rows: Array<[string, number, boolean]>) =>
    rows.map(([case_id, hints_opened, ever_green]) => ({ case_id, hints_opened, ever_green }))

const greenThroughHappy = marks(["h1", 0, true], ["h2", 0, true])

interface World {
    readonly service: CourseCaseService
    readonly tx: FakeTransaction
    readonly labs: MockOf<CourseLabService>
}

const world = async (
    query: ReadonlyArray<readonly [string, unknown]> = [],
    marksRows: unknown = [],
): Promise<World> => {
    const answers = new Map<string, unknown>([
        [LOCK_COURSE_LAB, [{ locked: "" }]],
        [SELECT_CASE_MARKS, marksRows],
        [SELECT_LATEST_CASE_RUNS, []],
        [INSERT_CASE_RUN, [{ event_id: EVENT }]],
        [MARK_CASE_GREEN, []],
        [MARK_CASE_HINT, []],
        [MARK_CASE_RESET, []],
        [MARK_CASE_SOLUTION, []],
        ...query,
    ])
    const tx = fakeTransaction(mockEntityManager({ query: [...answers].map(([sql, rows]) => [sql, rows] as const) }))
    const labs = mock<CourseLabService>()
    labs.readable.mockResolvedValue(LAB)
    labs.live.mockResolvedValue(LAB)
    const moduleRef = await Test.createTestingModule({
        providers: [
            CourseCaseService,
            { provide: PRIMARY_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: CourseLabService, useValue: labs },
        ],
    }).compile()
    return { service: moduleRef.get(CourseCaseService), tx, labs }
}

const writes = (tx: FakeTransaction): Array<unknown> => tx.committedWrites.map((write) => write.args[0])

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

const code = (value: CourseErrorCode) => expect.objectContaining({ code: value })

describe("CourseCaseService cases", () => {
    it("reads the lab as the learner may, then answers the cases with their newest runs", async () => {
        const { service, labs } = await world(
            [
                [
                    SELECT_LATEST_CASE_RUNS,
                    [
                        {
                            case_id: "h1",
                            status: "red",
                            ran_at: new Date(NOW),
                            created_at: new Date(NOW),
                            duration_ms: 700,
                            learner_commit: "d".repeat(40),
                            failed: { invariant: "order-cancelled", message: "still pending", expected: "cancelled" },
                        },
                    ],
                ],
            ],
            marks(["h1", 0, true]),
        )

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

        await expect(service.cases(LEARNER, LESSON)).rejects.toEqual(code(CourseErrorCode.PremiumRequired))
    })
})

describe("CourseCaseService openHint", () => {
    it("opens level 1 on an open case, stores it, and answers its text in the asked locale", async () => {
        const { service, tx } = await world([], greenThroughHappy)

        await expect(service.openHint(LEARNER, LESSON, "u1", 1, "en")).resolves.toEqual({
            caseId: "u1",
            level: 1,
            text: "hint 1",
        })

        expect(writes(tx)).toEqual([MARK_CASE_HINT])
        expect(tx.committedWrites[0]?.args[1]).toEqual([LEARNER, LESSON, "u1", 1, expect.anything()])
    })

    it("opens level 2 only after level 1 and level 3 only after level 2", async () => {
        const second = await world([], marks(["h1", 0, true], ["h2", 0, true], ["u1", 1, false]))
        await expect(second.service.openHint(LEARNER, LESSON, "u1", 2, "vi")).resolves.toMatchObject({
            level: 2,
            text: "gợi ý 2",
        })

        const skipped = await world([], greenThroughHappy)
        await expect(skipped.service.openHint(LEARNER, LESSON, "u1", 3, "vi")).rejects.toEqual(
            code(CourseErrorCode.HintOutOfOrder),
        )
        expect(writes(skipped.tx)).toEqual([])
    })

    it("answers an open level again without storing anything", async () => {
        const { service, tx } = await world([], marks(["h1", 0, true], ["h2", 0, true], ["u1", 2, false]))

        await expect(service.openHint(LEARNER, LESSON, "u1", 1, "vi")).resolves.toMatchObject({ text: "gợi ý 1" })
        expect(writes(tx)).toEqual([])
    })

    it("refuses a locked case, an unknown case and a level the case does not have", async () => {
        const locked = await world([], marks(["h1", 0, true]))
        await expect(locked.service.openHint(LEARNER, LESSON, "u1", 1, "vi")).rejects.toEqual(
            code(CourseErrorCode.CaseLocked),
        )

        const unknown = await world()
        await expect(unknown.service.openHint(LEARNER, LESSON, "nope", 1, "vi")).rejects.toEqual(
            code(CourseErrorCode.CaseNotFound),
        )

        const open = await world([], marks(["h1", 0, true], ["h2", 0, true], ["u1", 0, true]))
        await expect(open.service.openHint(LEARNER, LESSON, "u2", 2, "vi")).rejects.toEqual(
            code(CourseErrorCode.HintNotFound),
        )
        await expect(open.service.openHint(LEARNER, LESSON, "h2", 1, "vi")).rejects.toEqual(
            code(CourseErrorCode.HintNotFound),
        )
        await expect(open.service.openHint(LEARNER, LESSON, "h1", 2, "vi")).rejects.toEqual(
            code(CourseErrorCode.HintNotFound),
        )
        expect(writes(locked.tx)).toEqual([])
    })
})

describe("CourseCaseService openSolution", () => {
    it("records the solution of an open case as opened and answers it revealed", async () => {
        const { service, tx } = await world([], greenThroughHappy)

        await expect(service.openSolution(LEARNER, LESSON, "u1")).resolves.toEqual({ caseId: "u1", revealed: true })

        expect(writes(tx)).toEqual([MARK_CASE_SOLUTION])
        expect(tx.committedWrites[0]?.args[1]).toEqual([LEARNER, LESSON, "u1", expect.anything()])
    })

    it("stores nothing again for a solution already opened", async () => {
        const opened = [...greenThroughHappy, { case_id: "u1", hints_opened: 0, ever_green: false, solution_opened: true }]
        const { service, tx } = await world([], opened)

        await expect(service.openSolution(LEARNER, LESSON, "u1")).resolves.toEqual({ caseId: "u1", revealed: true })
        expect(writes(tx)).toEqual([])
    })

    it("refuses a locked case, an unknown case and a lab the learner may not read", async () => {
        const locked = await world([], marks(["h1", 0, true]))
        await expect(locked.service.openSolution(LEARNER, LESSON, "u1")).rejects.toEqual(code(CourseErrorCode.CaseLocked))
        expect(writes(locked.tx)).toEqual([])

        const unknown = await world()
        await expect(unknown.service.openSolution(LEARNER, LESSON, "nope")).rejects.toEqual(
            code(CourseErrorCode.CaseNotFound),
        )

        const plan = await world()
        plan.labs.readable.mockRejectedValue(new CourseError({ code: CourseErrorCode.PremiumRequired }))
        await expect(plan.service.openSolution(LEARNER, LESSON, "u1")).rejects.toEqual(
            code(CourseErrorCode.PremiumRequired),
        )
    })
})

describe("CourseCaseService recordCaseResult", () => {
    it("stores a green run and marks an open case ever green", async () => {
        const { service, tx } = await world()

        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf())).resolves.toEqual({ recorded: true })

        expect(writes(tx)).toEqual([INSERT_CASE_RUN, MARK_CASE_GREEN])
        expect(tx.committedWrites[0]?.args[1]).toEqual([
            LEARNER,
            LESSON,
            "h1",
            "happy",
            "green",
            NOW,
            800,
            "c".repeat(40),
            "{}",
            JSON.stringify([{ caseId: "h1", status: "green" }]),
            null,
            EVENT,
            expect.anything(),
        ])
    })

    it("stores a red run with its failure and marks nothing", async () => {
        const { service, tx } = await world()
        const failed = {
            invariant: "order-cancelled",
            message: "still pending",
            expected: "cancelled",
            actual: "pending",
        }

        await service.recordCaseResult(LEARNER, EVENT, resultOf({ status: "red", failed }))

        expect(writes(tx)).toEqual([INSERT_CASE_RUN])
        expect(tx.committedWrites[0]?.args[1]).toContain(JSON.stringify(failed))
    })

    it("changes nothing when the same client event comes again", async () => {
        const { service, tx } = await world([[INSERT_CASE_RUN, []]])

        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf())).resolves.toEqual({ recorded: false })

        expect(writes(tx)).toEqual([INSERT_CASE_RUN])
    })

    it("keeps a green run of a locked case but never lets it open the next one", async () => {
        const { service, tx } = await world()

        await expect(
            service.recordCaseResult(
                LEARNER,
                EVENT,
                resultOf({ caseId: "u2", kind: "unhappy", upTo: [{ caseId: "u2", status: "green" }] }),
            ),
        ).resolves.toEqual({ recorded: true })

        expect(writes(tx)).toEqual([INSERT_CASE_RUN])
    })

    it("records every case of upTo in the lab's order, each green one opening the next within the same upload", async () => {
        const { service, tx } = await world()
        const upTo = [
            { caseId: "u1", status: "green" as const },
            { caseId: "h2", status: "green" as const },
            { caseId: "h1", status: "green" as const },
        ]

        await expect(
            service.recordCaseResult(LEARNER, EVENT, resultOf({ caseId: "u1", kind: "unhappy", upTo })),
        ).resolves.toEqual({ recorded: true })

        expect(writes(tx)).toEqual([
            INSERT_CASE_RUN,
            INSERT_CASE_RUN,
            MARK_CASE_GREEN,
            INSERT_CASE_RUN,
            MARK_CASE_GREEN,
            MARK_CASE_GREEN,
        ])
        const args = tx.committedWrites.map((write) => write.args[1] as ReadonlyArray<unknown>)
        expect(args.filter((_, index) => writes(tx)[index] === MARK_CASE_GREEN).map((row) => row[2])).toEqual([
            "h1",
            "h2",
            "u1",
        ])
        // The named case keeps the upload's own event id; a covered case gets a stable id of its own, so a resend changes nothing.
        expect(args[0]?.[11]).toBe(EVENT)
        expect(args[1]?.[11]).toBe(caseRunEventIdOf(EVENT, "h1"))
        expect(args[1]?.[3]).toBe("happy")
    })

    it("stops at the first red case of upTo: the cases after it stay locked", async () => {
        const { service, tx } = await world()
        const upTo = [
            { caseId: "h1", status: "green" as const },
            { caseId: "h2", status: "red" as const },
            { caseId: "u1", status: "green" as const },
        ]

        await service.recordCaseResult(LEARNER, EVENT, resultOf({ caseId: "u1", kind: "unhappy", upTo }))

        const marked = tx.committedWrites
            .filter((write) => write.args[0] === MARK_CASE_GREEN)
            .map((write) => (write.args[1] as ReadonlyArray<unknown>)[2])
        expect(marked).toEqual(["h1"])
        const red = tx.committedWrites.find(
            (write) => write.args[0] === INSERT_CASE_RUN && (write.args[1] as ReadonlyArray<unknown>)[2] === "h2",
        )
        expect(String((red?.args[1] as ReadonlyArray<unknown>)[10])).toContain("trong lần chạy tới ca u1")
    })

    it("refuses an upTo that names a case after the named one or one twice", async () => {
        const { service, tx } = await world()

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
        ).rejects.toEqual(code(CourseErrorCode.PayloadInvalid))
        await expect(
            service.recordCaseResult(
                LEARNER,
                EVENT,
                resultOf({
                    upTo: [
                        { caseId: "h1", status: "green" },
                        { caseId: "h1", status: "red" },
                    ],
                }),
            ),
        ).rejects.toEqual(code(CourseErrorCode.PayloadInvalid))
        expect(writes(tx)).toEqual([])
    })

    it("refuses a case the lab does not have, the wrong kind and a lesson without a lab", async () => {
        const { service, labs, tx } = await world()

        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf({ caseId: "nope" }))).rejects.toEqual(
            code(CourseErrorCode.PayloadInvalid),
        )
        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf({ kind: "unhappy" }))).rejects.toEqual(
            code(CourseErrorCode.PayloadInvalid),
        )
        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf({ caseId: "u9" }))).rejects.toEqual(
            code(CourseErrorCode.PayloadInvalid),
        )
        labs.live.mockResolvedValue(null)
        await expect(service.recordCaseResult(LEARNER, EVENT, resultOf())).rejects.toEqual(
            code(CourseErrorCode.LessonNotFound),
        )
        expect(writes(tx)).toEqual([])
    })
})

describe("CourseCaseService recordHint", () => {
    const hint = (level: 1 | 2 | 3): CaseHintEvent => ({
        type: "case.hint",
        lessonId: LESSON,
        caseId: "u1",
        level,
        at: NOW,
    })

    it("records the next level and reports it new", async () => {
        const { service, tx } = await world([], greenThroughHappy)

        await expect(service.recordHint(LEARNER, hint(1))).resolves.toEqual({ recorded: true })

        expect(writes(tx)).toEqual([MARK_CASE_HINT])
    })

    it("does nothing for a level already open and refuses a level out of order, a locked case and a missing level", async () => {
        const open = await world([], marks(["h1", 0, true], ["h2", 0, true], ["u1", 1, false]))
        await expect(open.service.recordHint(LEARNER, hint(1))).resolves.toEqual({ recorded: false })
        expect(writes(open.tx)).toEqual([])
        await expect(open.service.recordHint(LEARNER, hint(3))).rejects.toEqual(code(CourseErrorCode.HintOutOfOrder))

        const locked = await world()
        await expect(locked.service.recordHint(LEARNER, hint(1))).rejects.toEqual(code(CourseErrorCode.CaseLocked))

        const missing = await world([], greenThroughHappy)
        await expect(missing.service.recordHint(LEARNER, { ...hint(1), caseId: "u3" })).rejects.toEqual(
            code(CourseErrorCode.CaseLocked),
        )
        const none = await world([], marks(["h1", 0, true], ["h2", 0, true], ["u1", 0, true]))
        await expect(none.service.recordHint(LEARNER, { ...hint(2), caseId: "u2" })).rejects.toEqual(
            code(CourseErrorCode.PayloadInvalid),
        )
    })
})

describe("CourseCaseService recordReset", () => {
    const reset = (caseId: string): CaseResetEvent => ({
        type: "case.reset",
        lessonId: LESSON,
        caseId,
        stashedBranch: `cua-toi-luu-${caseId}`,
        at: NOW,
    })

    it("records the branch the learner's work was stashed under for an unhappy case with a reference", async () => {
        const { service, tx } = await world()

        await expect(service.recordReset(LEARNER, reset("u1"))).resolves.toEqual({ recorded: true })

        expect(writes(tx)).toEqual([MARK_CASE_RESET])
        expect(tx.committedWrites[0]?.args[1]).toEqual([
            LEARNER,
            LESSON,
            "u1",
            "cua-toi-luu-u1",
            NOW,
            expect.anything(),
        ])
    })

    it("refuses a reset of a happy case without a rung, of an unhappy case without a reference, or of an unknown case", async () => {
        const { service, tx } = await world()

        await expect(service.recordReset(LEARNER, reset("h2"))).rejects.toEqual(code(CourseErrorCode.PayloadInvalid))
        await expect(service.recordReset(LEARNER, reset("u3"))).rejects.toEqual(code(CourseErrorCode.PayloadInvalid))
        await expect(service.recordReset(LEARNER, reset("nope"))).rejects.toEqual(code(CourseErrorCode.CaseNotFound))
        expect(writes(tx)).toEqual([])
    })
})

describe("CourseCaseService hint gating", () => {
    const opened = "2026-11-25T01:00:00.000Z"
    const hinted = [
        { case_id: "h1", hints_opened: 0, ever_green: true, solution_opened: false },
        { case_id: "h2", hints_opened: 0, ever_green: true, solution_opened: false },
        { case_id: "u1", hints_opened: 1, ever_green: false, solution_opened: false, hint_opened_at: new Date(opened) },
    ]
    const runAt = (created: string) => [
        {
            case_id: "u1",
            status: "red",
            ran_at: new Date(created),
            duration_ms: 500,
            learner_commit: null,
            failed: null,
            created_at: new Date(created),
        },
    ]

    it("refuses level 2 until a run was stored after level 1 opened", async () => {
        const never = await world([], hinted)
        await expect(never.service.openHint(LEARNER, LESSON, "u1", 2, "vi")).rejects.toEqual(code(CourseErrorCode.HintNeedsRun))
        expect(writes(never.tx)).toEqual([])

        const before = await world([[SELECT_LATEST_CASE_RUNS, runAt("2026-11-25T00:59:00.000Z")]], hinted)
        await expect(before.service.openHint(LEARNER, LESSON, "u1", 2, "vi")).rejects.toEqual(code(CourseErrorCode.HintNeedsRun))
    })

    it("opens level 2 once a run was stored after level 1 opened", async () => {
        const { service, tx } = await world([[SELECT_LATEST_CASE_RUNS, runAt("2026-11-25T01:05:00.000Z")]], hinted)

        await expect(service.openHint(LEARNER, LESSON, "u1", 2, "vi")).resolves.toMatchObject({ level: 2, text: "gợi ý 2" })
        expect(writes(tx)).toEqual([MARK_CASE_HINT])
    })

    it("answers a device hint upload of a level not earned yet as not recorded, never as a failure", async () => {
        const { service, tx } = await world([], hinted)
        const event: CaseHintEvent = { type: "case.hint", lessonId: LESSON, caseId: "u1", level: 2, at: NOW }

        await expect(service.recordHint(LEARNER, event)).resolves.toEqual({ recorded: false })
        expect(writes(tx)).toEqual([])
    })
})

describe("CourseCaseService predictions", () => {
    const withPredict = (() => {
        const raw = labRecordFixture()
        const happy = raw.happy as Array<Record<string, unknown>>
        happy[0] = {
            ...happy[0],
            predict: {
                question: "Em đoán order thế nào?",
                options: [
                    { id: "a", text: "confirmed" },
                    { id: "b", text: "vẫn pending" },
                ],
                answer: "b",
                why: "Code chưa gọi confirm.",
            },
        }
        const parsed = courseLabCheckOf(LESSON, raw)
        if (!parsed.ok) throw new Error(parsed.refusal)
        return { version: "abc123def456", record: parsed.record }
    })()
    const predicting = async (query: ReadonlyArray<readonly [string, unknown]> = [], rows: unknown = []): Promise<World> => {
        const built = await world([[MARK_CASE_PREDICTION, []], ...query], rows)
        built.labs.readable.mockResolvedValue(withPredict)
        return built
    }
    const ran = [
        { case_id: "h1", status: "red", ran_at: new Date(NOW), duration_ms: 500, learner_commit: null, failed: null, created_at: new Date(NOW) },
    ]

    it("answers the question without the outcome before the case ran", async () => {
        const { service } = await predicting()

        const view = await service.predictions(LEARNER, LESSON, "vi")

        expect(view.predictions).toEqual([
            expect.objectContaining({ caseId: "h1", chosen: null, revealed: false, answer: null, why: null }),
        ])
    })

    it("stores the option chosen before the first run", async () => {
        const { service, tx } = await predicting()

        await expect(service.predict(LEARNER, LESSON, "h1", "a")).resolves.toEqual({ caseId: "h1", chosen: "a" })

        expect(writes(tx)).toEqual([MARK_CASE_PREDICTION])
        expect(tx.committedWrites[0]?.args[1]).toEqual([LEARNER, LESSON, "h1", "a", expect.anything()])
    })

    it("stores a skip as the empty option and answers it as no choice", async () => {
        const { service, tx } = await predicting()

        await expect(service.predict(LEARNER, LESSON, "h1", null)).resolves.toEqual({ caseId: "h1", chosen: null })
        expect(tx.committedWrites[0]?.args[1]).toEqual([LEARNER, LESSON, "h1", "", expect.anything()])
    })

    it("keeps the first answer: asking again stores nothing", async () => {
        const rows = [{ case_id: "h1", hints_opened: 0, ever_green: false, solution_opened: false, predicted_option: "b" }]
        const { service, tx } = await predicting([], rows)

        await expect(service.predict(LEARNER, LESSON, "h1", "a")).resolves.toEqual({ caseId: "h1", chosen: "b" })
        expect(writes(tx)).toEqual([])
    })

    it("refuses a prediction once the case ran, an option that is not the case's and a case that asks none", async () => {
        const closed = await predicting([[SELECT_LATEST_CASE_RUNS, ran]])
        await expect(closed.service.predict(LEARNER, LESSON, "h1", "a")).rejects.toEqual(code(CourseErrorCode.PredictClosed))
        expect(writes(closed.tx)).toEqual([])

        const open = await predicting()
        await expect(open.service.predict(LEARNER, LESSON, "h1", "z")).rejects.toEqual(code(CourseErrorCode.PredictNotFound))
        await expect(open.service.predict(LEARNER, LESSON, "h2", "a")).rejects.toEqual(code(CourseErrorCode.PredictNotFound))
        await expect(open.service.predict(LEARNER, LESSON, "nope", "a")).rejects.toEqual(code(CourseErrorCode.CaseNotFound))
    })

    it("tells the outcome once the case ran", async () => {
        const rows = [{ case_id: "h1", hints_opened: 0, ever_green: false, solution_opened: false, predicted_option: "a" }]
        const { service } = await predicting([[SELECT_LATEST_CASE_RUNS, ran]], rows)

        const view = await service.predictions(LEARNER, LESSON, "vi")

        expect(view.predictions[0]).toMatchObject({ chosen: "a", revealed: true, answer: "b", why: "Code chưa gọi confirm." })
    })
})

const traceOf = (over: Partial<CaseTraceEvent> = {}): CaseTraceEvent => ({
    type: "case.trace",
    lessonId: LESSON,
    caseId: "h1",
    ranAt: NOW,
    events: [
        { atMs: 0, service: "frontend", kind: "request", text: "POST /checkout → orders", amount: 1_200_000 },
        { atMs: 126, service: "check", kind: "db", text: "wallet còn 3.800.000đ, cần 5.000.000đ", failed: true },
    ],
    ...over,
})

describe("CourseCaseService timelines", () => {
    it("keeps the timeline of a red run as the case's one row, and says it recorded", async () => {
        const { service } = await world([[UPSERT_CASE_TRACE, [{ case_id: "h1" }]]])

        const receipt = await service.recordCaseTrace(LEARNER, traceOf())

        expect(receipt).toEqual({ recorded: true })
    })

    it("says nothing was recorded when a newer run already holds the row", async () => {
        const { service } = await world([[UPSERT_CASE_TRACE, []]])

        expect(await service.recordCaseTrace(LEARNER, traceOf())).toEqual({ recorded: false })
    })

    it("refuses a timeline of a case the lab does not have", async () => {
        const { service } = await world()

        await expect(service.recordCaseTrace(LEARNER, traceOf({ caseId: "no-such-case" }))).rejects.toEqual(
            code(CourseErrorCode.CaseNotFound),
        )
    })

    it("reads the stored timeline with nulls for what a line does not carry, and null when none was uploaded", async () => {
        const stored = {
            case_id: "h1",
            ran_at: new Date(NOW),
            events: [
                { atMs: 0, service: "frontend", kind: "request", text: "POST /checkout → orders", amount: 1_200_000 },
                { atMs: 126, service: "check", kind: "db", text: "wallet sai", failed: true },
            ],
        }
        const { service, labs } = await world([[SELECT_CASE_TRACE, [stored]]])

        const view = await service.caseTrace(LEARNER, LESSON, "h1")

        expect(labs.readable).toHaveBeenCalledWith(LEARNER, LESSON)
        expect(view).toEqual({
            caseId: "h1",
            ranAt: NOW,
            events: [
                { atMs: 0, service: "frontend", kind: "request", text: "POST /checkout → orders", amount: 1_200_000, status: null, failed: false },
                { atMs: 126, service: "check", kind: "db", text: "wallet sai", amount: null, status: null, failed: true },
            ],
        })
        const empty = await world([[SELECT_CASE_TRACE, []]])
        expect(await empty.service.caseTrace(LEARNER, LESSON, "h1")).toBeNull()
    })
})
