import { Test } from "@nestjs/testing"
import type { CaseResetEvent } from "@modules/platform/relay-protocol"
import {
    taskNamesLesson,
    toCaseResultInput,
    toCaseTraceInput,
    type CourseCaseResultRawInput,
    type CourseCaseTraceRawInput,
} from "./course-case-upload.mapper"

const COURSE_CASE_UPLOAD_MAPPER: unique symbol = Symbol("course-case-upload.mapper")
const mappers = { taskNamesLesson, toCaseResultInput, toCaseTraceInput }

const build = async (): Promise<typeof mappers> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: COURSE_CASE_UPLOAD_MAPPER, useFactory: () => mappers }],
    }).compile()
    return moduleRef.get<typeof mappers>(COURSE_CASE_UPLOAD_MAPPER)
}

const RESET: CaseResetEvent = {
    type: "case.reset",
    lessonId: "checkout",
    caseId: "double-pay",
    stashedBranch: "stash/double-pay",
    at: "2026-11-08T10:00:00.000Z",
}

const RESULT: CourseCaseResultRawInput = {
    eventId: "e1",
    taskId: "course:payments/checkout",
    lessonId: "checkout",
    caseId: "double-pay",
    kind: "unhappy",
    status: "green",
    ranAt: "2026-11-08T10:00:00.000Z",
    durationMs: 120,
    chaos: [{ key: "latency", value: "200" }],
    upTo: [{ caseId: "happy-pay", status: "green" }],
}

const BASE_RESULT = {
    eventId: "e1",
    taskId: "course:payments/checkout",
    lessonId: "checkout",
    caseId: "double-pay",
    kind: "unhappy",
    status: "green",
    ranAt: "2026-11-08T10:00:00.000Z",
    durationMs: 120,
    chaos: [{ key: "latency", value: "200" }],
    upTo: [{ caseId: "happy-pay", status: "green" }],
}

describe("taskNamesLesson", () => {
    it("accepts a course task id that ends with the event's lesson", async () => {
        const { taskNamesLesson: names } = await build()

        expect(names("course:payments/checkout", RESET)).toBe(true)
    })

    it("refuses a task id of another lesson or outside the course namespace", async () => {
        const { taskNamesLesson: names } = await build()

        expect(names("course:payments/refund", RESET)).toBe(false)
        expect(names("harness:payments/checkout", RESET)).toBe(false)
    })
})

describe("toCaseResultInput", () => {
    it("maps a passing run with a null commit and no failed block", async () => {
        const { toCaseResultInput: toInput } = await build()

        expect(toInput(RESULT)).toEqual({ ...BASE_RESULT, learnerCommit: null })
        expect(toInput({ ...RESULT, failed: null })).not.toHaveProperty("failed")
    })

    it("keeps the commit and every failure detail the run reported", async () => {
        const { toCaseResultInput: toInput } = await build()

        const input = toInput({
            ...RESULT,
            status: "red",
            learnerCommit: "abc123",
            failed: {
                invariant: "paid-once",
                invariants: ["paid-once", "ledger-balanced"],
                message: "charged twice",
                expected: "1",
                actual: "2",
            },
        })

        expect(input).toEqual({
            ...BASE_RESULT,
            status: "red",
            learnerCommit: "abc123",
            failed: {
                invariant: "paid-once",
                invariants: ["paid-once", "ledger-balanced"],
                message: "charged twice",
                expected: "1",
                actual: "2",
            },
        })
    })

    it("drops failure details the upload left null and nulls a missing invariant", async () => {
        const { toCaseResultInput: toInput } = await build()

        const input = toInput({
            ...RESULT,
            failed: { invariants: null, message: "boom", expected: null, actual: null },
        })

        expect(input["failed"]).toEqual({ invariant: null, message: "boom" })
    })
})

describe("toCaseTraceInput", () => {
    it("keeps amount, status and a failed flag only when the event carries them", async () => {
        const { toCaseTraceInput: toInput } = await build()
        const trace: CourseCaseTraceRawInput = {
            eventId: "t1",
            taskId: "course:payments/checkout",
            lessonId: "checkout",
            caseId: "double-pay",
            ranAt: "2026-11-08T10:00:00.000Z",
            events: [
                { atMs: 0, service: "api", kind: "request", text: "POST /pay", amount: 50000, status: 200, failed: true },
                { atMs: 5, service: "db", kind: "db", text: "insert", amount: null, status: null, failed: false },
                { atMs: 9, service: "lab", kind: "chaos", text: "latency" },
            ],
        }

        expect(toInput(trace)).toEqual({
            eventId: "t1",
            taskId: "course:payments/checkout",
            lessonId: "checkout",
            caseId: "double-pay",
            ranAt: "2026-11-08T10:00:00.000Z",
            events: [
                { atMs: 0, service: "api", kind: "request", text: "POST /pay", amount: 50000, status: 200, failed: true },
                { atMs: 5, service: "db", kind: "db", text: "insert" },
                { atMs: 9, service: "lab", kind: "chaos", text: "latency" },
            ],
        })
    })
})
