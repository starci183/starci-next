import {
    conceptGraphRecordCheckOf,
    conceptGraphRecordHashOf,
    conceptGraphRecordVersionOf,
    conceptGraphFreeLessonsOf,
    conceptGraphViewOf,
} from "./course-concept-graph-record.policy"
import { conceptGraphRecordFixture } from "./course-lab.testing"

type Dict = Record<string, unknown>

const nodesOf = (value: Dict): Array<Dict> => value.nodes as Array<Dict>

describe("conceptGraphRecordCheckOf", () => {
    it("reads the graph record under the key essentials", () => {
        const checked = conceptGraphRecordCheckOf("essentials", conceptGraphRecordFixture())
        expect(checked.ok).toBe(true)
    })

    it("refuses another key as COURSE_KEY_MISMATCH, never renaming it", () => {
        expect(conceptGraphRecordCheckOf("graph", conceptGraphRecordFixture())).toEqual({ ok: false, refusal: "COURSE_KEY_MISMATCH" })
    })

    it("refuses a record of another schema, a missing cluster, a repeated node and a require that does not stand before its node", () => {
        const fixture = conceptGraphRecordFixture()
        const invalid = { ok: false, refusal: "COURSE_CONCEPT_GRAPH_INVALID" }
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, schema: "other@1" })).toEqual(invalid)
        const [first, second, third] = nodesOf(fixture)
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, nodes: [first, { ...second, cluster: "nowhere" }] })).toEqual(invalid)
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, nodes: [first, first] })).toEqual(invalid)
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, nodes: [third, first, second] })).toEqual(invalid)
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, clusters: [] })).toEqual(invalid)
    })

    it("labels a version by the head of the content hash", () => {
        const checked = conceptGraphRecordCheckOf("essentials", conceptGraphRecordFixture())
        if (!checked.ok) throw new Error(checked.refusal)
        const hash = conceptGraphRecordHashOf(checked.record)
        expect(hash).toMatch(/^[0-9a-f]{64}$/u)
        expect(hash.startsWith(conceptGraphRecordVersionOf(hash))).toBe(true)
    })
})

describe("conceptGraphViewOf", () => {
    it("joins each bubble's lesson to its course and its live lab, and names a cluster with no English as null", () => {
        const checked = conceptGraphRecordCheckOf("essentials", conceptGraphRecordFixture())
        if (!checked.ok) throw new Error(checked.refusal)

        const view = conceptGraphViewOf(checked.record, new Map([["saga-compensation", "shop-giay"]]), new Set(["saga-compensation"]))

        expect(view.clusters).toEqual([
            { id: "foundations", name: { vi: "Nền tảng", en: null }, free: false },
            { id: "consistency", name: { vi: "Nhất quán", en: "Consistency" }, free: false },
        ])
        expect(view.nodes).toEqual([
            {
                id: "request-lifecycle",
                term: "Request lifecycle",
                kind: "concept",
                clusterId: "foundations",
                summary: "Biết một request đi qua những ô nào.",
                requires: [],
                lessonId: "checkout-request-lifecycle",
                courseId: null,
                available: false,
            },
            {
                id: "saga",
                term: "Saga",
                kind: "pattern",
                clusterId: "consistency",
                summary: "Bù trừ từng bước khi một bước sau hỏng.",
                requires: ["request-lifecycle"],
                lessonId: "saga-compensation",
                courseId: "shop-giay",
                available: true,
            },
            {
                id: "two-phase-commit",
                term: "Two-phase commit",
                kind: "trade-off",
                clusterId: "consistency",
                summary: "Khoá mọi bên rồi mới commit cùng lúc.",
                requires: ["request-lifecycle", "saga"],
                lessonId: null,
                courseId: null,
                available: false,
            },
        ])
    })
})

describe("cluster free flag", () => {
    const withFree = (flags: Record<string, unknown>): Dict => {
        const fixture = conceptGraphRecordFixture()
        const clusters = (fixture.clusters as Array<Dict>).map((each) =>
            (each.id as string) in flags ? { ...each, free: flags[each.id as string] } : each,
        )
        return { ...fixture, clusters }
    }

    it("answers free only for a cluster that says true; absent or malformed reads as false and never refuses the graph", () => {
        const checked = conceptGraphRecordCheckOf("essentials", withFree({ foundations: true, consistency: "yes" }))
        if (!checked.ok) throw new Error(checked.refusal)

        const view = conceptGraphViewOf(checked.record, new Map(), new Set())

        expect(view.clusters.map((each) => [each.id, each.free])).toEqual([
            ["foundations", true],
            ["consistency", false],
        ])
    })

    it("frees every lesson a node of a free cluster names, and no other", () => {
        const checkedOf = (flags: Record<string, unknown>) => {
            const checked = conceptGraphRecordCheckOf("essentials", withFree(flags))
            if (!checked.ok) throw new Error(checked.refusal)
            return checked.record
        }

        expect([...conceptGraphFreeLessonsOf(checkedOf({ consistency: true }))]).toEqual(["saga-compensation"])
        expect([...conceptGraphFreeLessonsOf(checkedOf({ foundations: true, consistency: true }))]).toEqual([
            "checkout-request-lifecycle",
            "saga-compensation",
        ])
        expect(conceptGraphFreeLessonsOf(checkedOf({})).size).toBe(0)
    })
})
