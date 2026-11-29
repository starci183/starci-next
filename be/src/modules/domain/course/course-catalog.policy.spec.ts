import {
    catalogDetailOf,
    catalogEntryOf,
    catalogOrderCompare,
    labCaseIdsOf,
    labTermsOf,
    lessonProgressOf,
} from "./course-catalog.policy"
import { courseRecordFixture } from "./course-lab.testing"
import { courseRecordCheckOf } from "./course-record.policy"

const recordOf = () => {
    const checked = courseRecordCheckOf("shop-giay", courseRecordFixture())
    if (!checked.ok) throw new Error(checked.refusal)
    return checked.record
}

const SAGA_TERMS = labTermsOf([
    { id: "saga", term: "saga bù trừ" },
    { id: "retry", term: "retry" },
])

describe("catalogEntryOf", () => {
    it("words a lesson by its lab's own term and marks it available when a lab is live", () => {
        const entry = catalogEntryOf(recordOf(), new Map([["saga-compensation", SAGA_TERMS]]))

        expect(entry.courseId).toBe("shop-giay")
        expect(entry.title).toEqual({ vi: "Your shoe shop", en: "Your shoe shop" })
        expect(entry.summary.en).toBe("One shoe shop that grows.")
        expect(entry.lessons[0]).toEqual({
            lessonId: "saga-compensation",
            concept: "saga",
            conceptTerm: "saga bù trừ",
            title: { vi: "saga bù trừ", en: "saga bù trừ" },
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
        const entry = catalogEntryOf(recordOf(), new Map([["saga-compensation", labTermsOf([{ id: "retry", term: "retry" }])]]))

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
        const lone = {
            ...record,
            title: { vi: "Kiểm và ghi trong một câu", en: "Atomic conditional update" },
            description: { vi: "Gộp kiểm và ghi vào một câu.", en: "Fold the check and the write into one statement." },
            order: 10,
            lessons: [record.lessons[0]!],
        }
        const entry = catalogEntryOf(lone, new Map([["saga-compensation", SAGA_TERMS]]))

        expect(entry.lessons[0]?.title).toEqual({ vi: "Atomic conditional update", en: "Atomic conditional update" })
        expect(entry.lessons[0]?.conceptTerm).toBe("saga bù trừ")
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
        const of = (courseId: string, order: number | null) => ({ ...catalogEntryOf(recordOf(), new Map()), courseId, order })
        const sorted = [of("b", null), of("z", 2), of("a", null), of("c", 1)].sort(catalogOrderCompare)

        expect(sorted.map((each) => each.courseId)).toEqual(["c", "z", "a", "b"])
    })
})

describe("catalogDetailOf", () => {
    it("draws a node that stands for no service with service null", () => {
        const record = recordOf()
        const { service: _service, ...database } = record.system.nodes[0]!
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
            label: { vi: "Đơn hàng", en: "Orders" },
            role: { vi: "nhận checkout", en: "takes the checkout" },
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
            { id: "saga", term: "saga bù trừ" },
            { id: "retry", term: "retry" },
        ])
        expect(labTermsOf(null)).toEqual([])
        expect(labTermsOf([{ id: "saga" }])).toEqual([])
    })
})

describe("lessonProgressOf", () => {
    const ORDER = ["h1", "h2", "u1"]
    const green = (...ids: Array<string>) => ids.map((caseId) => ({ caseId, everGreen: true }))
    const runs = (entries: Record<string, string>) => Object.entries(entries).map(([caseId, status]) => ({ caseId, status }))

    it("is not started before any stored run of a case of the lab", () => {
        expect(lessonProgressOf(ORDER, [], [])).toEqual({ state: "NOT_STARTED", passed: 0, total: 3 })
        // A run of a case the lab no longer has is no start.
        expect(lessonProgressOf(ORDER, [], runs({ gone: "green" }))).toEqual({ state: "NOT_STARTED", passed: 0, total: 3 })
    })

    it("counts the open cases green on their newest run while in progress", () => {
        expect(lessonProgressOf(ORDER, [], runs({ h1: "red" }))).toEqual({ state: "IN_PROGRESS", passed: 0, total: 3 })
        expect(lessonProgressOf(ORDER, green("h1"), runs({ h1: "green", h2: "red" }))).toEqual({
            state: "IN_PROGRESS",
            passed: 1,
            total: 3,
        })
        // A green run of a locked case is kept but counts for nothing (essentials rule 5).
        expect(lessonProgressOf(ORDER, [], runs({ h1: "red", u1: "green" }))).toMatchObject({ passed: 0 })
        // A case green once and red again is not passed: the submit gate counts the newest run.
        expect(lessonProgressOf(ORDER, green("h1", "h2", "u1"), runs({ h1: "green", h2: "green", u1: "red" }))).toEqual({
            state: "IN_PROGRESS",
            passed: 2,
            total: 3,
        })
    })

    it("is done once every case is green on its newest run, and never done for a lab with no case", () => {
        expect(lessonProgressOf(ORDER, green("h1", "h2", "u1"), runs({ h1: "green", h2: "green", u1: "green" }))).toEqual({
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
        const progress = new Map([["saga-compensation", { state: "IN_PROGRESS" as const, passed: 1, total: 5 }]])

        const entry = catalogEntryOf(recordOf(), new Map([["saga-compensation", SAGA_TERMS]]), progress)

        expect(entry.lessons.map((each) => [each.lessonId, each.progress])).toEqual([
            ["saga-compensation", { state: "IN_PROGRESS", passed: 1, total: 5 }],
            ["idempotency-key", null],
        ])
        expect(catalogDetailOf(recordOf(), new Map(), progress).lessons[0]?.progress).toBeNull()
    })
})
