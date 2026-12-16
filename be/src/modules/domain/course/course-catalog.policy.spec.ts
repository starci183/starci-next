import { Test } from "@nestjs/testing"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import {
    catalogDetailOf,
    catalogEntryOf,
    catalogOrderCompare,
    labCaseIdsOf,
    labTermsOf,
    lessonProgressOf,
    type ProgressCaseMark,
    type ProgressCaseRun,
} from "./course-catalog.policy"
import type { CourseLessonProgressView } from "./course-catalog.contracts"
import { courseRecordFixture } from "./course-case-view.policy.spec"
import { courseRecordCheckOf, type CourseRecord } from "./course-record.policy"

const CATALOG_POLICY: unique symbol = Symbol("course.catalog-policy")

const build = async (): Promise<typeof catalogEntryOf> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: CATALOG_POLICY, useFactory: () => catalogEntryOf }],
    }).compile()
    return moduleRef.get<typeof catalogEntryOf>(CATALOG_POLICY)
}

const recordOf = (): CourseRecord => {
    const checked = courseRecordCheckOf("shop-giay", courseRecordFixture())
    if (!checked.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
    return checked.record
}

const SAGA_TERMS = labTermsOf([
    { id: "saga", term: "saga compensation" },
    { id: "retry", term: "retry" },
])

describe("catalogEntryOf", () => {
    it("words a lesson by its lab's own term and marks it available when a lab is live", async () => {
        const entryOf = await build()
        const entry = entryOf(recordOf(), new Map([["saga-compensation", SAGA_TERMS]]))

        expect(entry.courseId).toBe("shop-giay")
        expect(entry.title).toEqual({ vi: "Your shoe shop", en: "Your shoe shop" })
        expect(entry.summary.en).toBe("One shoe shop that grows.")
        expect(entry.lessons[0]).toEqual({
            lessonId: "saga-compensation",
            concept: "saga",
            conceptTerm: "saga compensation",
            title: { vi: "saga compensation", en: "saga compensation" },
            available: true,
            progress: null,
        })
    })

    it("falls back to the concept id and marks a lesson without a live lab unavailable", () => {
        const entry = catalogEntryOf(recordOf(), new Map())

        expect(entry.lessons.map((each) => each.available)).toEqual([false, false])
        expect(entry.lessons[1]).toMatchObject({
            lessonId: "idempotency-key",
            conceptTerm: "idempotency-key",
            title: { vi: "idempotency-key", en: "idempotency-key" },
        })
    })

    it("falls back to the concept id when the lab names no term for the concept, yet the lesson stays available", () => {
        const entry = catalogEntryOf(
            recordOf(),
            new Map([["saga-compensation", labTermsOf([{ id: "retry", term: "retry" }])]]),
        )

        expect(entry.lessons[0]).toMatchObject({ conceptTerm: "saga", available: true })
    })

    it("keeps the lessons in the order of the record and carries no system", () => {
        const entry = catalogEntryOf(recordOf(), new Map())

        expect(entry.lessons.map((each) => each.lessonId)).toEqual(["saga-compensation", "idempotency-key"])
        expect(entry).not.toHaveProperty("system")
    })
})

describe("catalogEntryOf, one-lesson course", () => {
    it("titles the lone lesson as its course and carries the order and the description", () => {
        const record = recordOf()
        const firstLesson = record.lessons[0]
        if (firstLesson === undefined) return
        const lone: CourseRecord = {
            ...record,
            title: { vi: "Check and write in one statement vi", en: "Atomic conditional update" },
            description: {
                vi: "Fold check and write into one statement vi.",
                en: "Fold the check and the write into one statement.",
            },
            order: 10,
            lessons: [firstLesson],
        }
        const entry = catalogEntryOf(lone, new Map([["saga-compensation", SAGA_TERMS]]))

        expect(entry.lessons[0]?.title).toEqual({ vi: "Atomic conditional update", en: "Atomic conditional update" })
        expect(entry.lessons[0]?.conceptTerm).toBe("saga compensation")
        expect(entry.order).toBe(10)
        expect(entry.description.en).toBe("Fold the check and the write into one statement.")
    })

    it("falls back to the summary for the description and to null for the order", () => {
        const entry = catalogEntryOf(recordOf(), new Map())

        expect(entry.description).toEqual(entry.summary)
        expect(entry.order).toBeNull()
    })
})

describe("catalogOrderCompare", () => {
    it("sorts by order, a course without one last, ties by id", () => {
        const of = (courseId: string, order: number | null) => ({
            ...catalogEntryOf(recordOf(), new Map()),
            courseId,
            order,
        })
        const sorted = [of("b", null), of("z", 2), of("a", null), of("c", 1)].sort(catalogOrderCompare)

        expect(sorted.map((each) => each.courseId)).toEqual(["c", "z", "a", "b"])
    })
})

describe("catalogDetailOf", () => {
    it("draws a node that stands for no service with service null", () => {
        const record = recordOf()
        const firstNode = record.system.nodes[0]
        if (firstNode === undefined) return
        const { service: _service, ...database } = firstNode
        const detail = catalogDetailOf({ ...record, system: { ...record.system, nodes: [database] } }, new Map())

        expect(detail.system.nodes[0]?.service).toBeNull()
    })

    it("adds the system map of the intro to the entry", () => {
        const detail = catalogDetailOf(recordOf(), new Map())

        expect(detail.lessons).toHaveLength(2)
        expect(detail.system.nodes.map((each) => each.id)).toEqual(["orders", "payments", "stock"])
        expect(detail.system.nodes[0]).toEqual({
            id: "orders",
            service: "orders",
            label: { vi: "vi: Orders", en: "Orders" },
            role: { vi: "vi: takes the checkout", en: "takes the checkout" },
        })
        expect(detail.system.edges).toEqual([
            { from: "orders", to: "payments" },
            { from: "orders", to: "stock" },
        ])
    })
})

describe("labTermsOf", () => {
    it("reads the allowed terms of a lab record and none from anything else", () => {
        expect(SAGA_TERMS).toEqual([
            { id: "saga", term: "saga compensation" },
            { id: "retry", term: "retry" },
        ])
        expect(labTermsOf(null)).toEqual([])
        expect(labTermsOf([{ id: "saga" }])).toEqual([])
    })
})

describe("lessonProgressOf", () => {
    const ORDER = ["h1", "h2", "u1"]
    const green = (...ids: Array<string>): Array<ProgressCaseMark> =>
        ids.map((caseId) => ({ caseId, everGreen: true }))
    const runs = (entries: Record<string, string>): Array<ProgressCaseRun> =>
        Object.entries(entries).map(([caseId, status]) => ({ caseId, status }))

    it("is not started before any stored run of a case of the lab", () => {
        expect(lessonProgressOf(ORDER, [], [])).toEqual({ state: "NOT_STARTED", passed: 0, total: 3 })
        expect(lessonProgressOf(ORDER, [], runs({ gone: "green" }))).toEqual({
            state: "NOT_STARTED",
            passed: 0,
            total: 3,
        })
    })

    it("counts the open cases green on their newest run while in progress", () => {
        expect(lessonProgressOf(ORDER, [], runs({ h1: "red" }))).toEqual({ state: "IN_PROGRESS", passed: 0, total: 3 })
        expect(lessonProgressOf(ORDER, green("h1"), runs({ h1: "green", h2: "red" }))).toEqual({
            state: "IN_PROGRESS",
            passed: 1,
            total: 3,
        })
        expect(lessonProgressOf(ORDER, [], runs({ h1: "red", u1: "green" }))).toMatchObject({ passed: 0 })
        expect(lessonProgressOf(ORDER, green("h1", "h2", "u1"), runs({ h1: "green", h2: "green", u1: "red" }))).toEqual({
            state: "IN_PROGRESS",
            passed: 2,
            total: 3,
        })
    })

    it("is done once every case is green on its newest run, and never done for a lab with no case", () => {
        expect(
            lessonProgressOf(ORDER, green("h1", "h2", "u1"), runs({ h1: "green", h2: "green", u1: "green" })),
        ).toEqual({
            state: "DONE",
            passed: 3,
            total: 3,
        })
        expect(lessonProgressOf([], [], [])).toEqual({ state: "NOT_STARTED", passed: 0, total: 0 })
    })

    it("reads the stored case ids as a list of ids, anything else as none", () => {
        expect(labCaseIdsOf(["h1", "u1"])).toEqual(["h1", "u1"])
        expect(labCaseIdsOf(null)).toEqual([])
        expect(labCaseIdsOf([1, 2])).toEqual([])
    })
})

describe("catalogEntryOf progress", () => {
    it("carries the progress of a lesson with a live lab and null for one without", () => {
        const progress = new Map<string, CourseLessonProgressView>([
            ["saga-compensation", { state: "IN_PROGRESS", passed: 1, total: 5 }],
        ])

        const entry = catalogEntryOf(recordOf(), new Map([["saga-compensation", SAGA_TERMS]]), progress)

        expect(entry.lessons.map((each) => [each.lessonId, each.progress])).toEqual([
            ["saga-compensation", { state: "IN_PROGRESS", passed: 1, total: 5 }],
            ["idempotency-key", null],
        ])
        expect(catalogDetailOf(recordOf(), new Map(), progress).lessons[0]?.progress).toBeNull()
    })
})
