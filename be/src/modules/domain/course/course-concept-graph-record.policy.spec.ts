import { Test } from "@nestjs/testing"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import {
    conceptGraphFreeLessonsOf,
    conceptGraphRecordCheckOf,
    conceptGraphRecordHashOf,
    conceptGraphRecordVersionOf,
    conceptGraphViewOf,
    type CourseConceptGraphRecord,
} from "./course-concept-graph-record.policy"
import { conceptGraphRecordFixture } from "./course-case-view.policy.spec"

const GRAPH_POLICY: unique symbol = Symbol("course.concept-graph-policy")

const build = async (): Promise<typeof conceptGraphRecordCheckOf> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: GRAPH_POLICY, useFactory: () => conceptGraphRecordCheckOf }],
    }).compile()
    return moduleRef.get<typeof conceptGraphRecordCheckOf>(GRAPH_POLICY)
}

const graphRecordOf = (value: unknown = conceptGraphRecordFixture()): CourseConceptGraphRecord => {
    const checked = conceptGraphRecordCheckOf("essentials", value)
    if (!checked.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
    return checked.record
}

describe("conceptGraphRecordCheckOf", () => {
    it("reads the graph record under the key essentials", async () => {
        const check = await build()
        expect(check("essentials", conceptGraphRecordFixture()).ok).toBe(true)
    })

    it("refuses another key as COURSE_KEY_MISMATCH, never renaming it", () => {
        expect(conceptGraphRecordCheckOf("graph", conceptGraphRecordFixture())).toEqual({
            ok: false,
            refusal: "COURSE_KEY_MISMATCH",
        })
    })

    it("refuses a record of another schema, a missing cluster, a repeated node and a require that does not stand before its node", () => {
        const fixture = graphRecordOf()
        const invalid = { ok: false, refusal: "COURSE_CONCEPT_GRAPH_INVALID" }
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, schema: "other@1" })).toEqual(invalid)
        const [first, second, third] = fixture.nodes
        expect(
            conceptGraphRecordCheckOf("essentials", { ...fixture, nodes: [first, { ...second, cluster: "nowhere" }] }),
        ).toEqual(invalid)
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, nodes: [first, first] })).toEqual(invalid)
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, nodes: [third, first, second] })).toEqual(invalid)
        expect(conceptGraphRecordCheckOf("essentials", { ...fixture, clusters: [] })).toEqual(invalid)
    })

    it("labels a version by the head of the content hash", () => {
        const record = graphRecordOf()
        const hash = conceptGraphRecordHashOf(record)
        expect(hash).toMatch(/^[0-9a-f]{64}$/u)
        expect(hash.startsWith(conceptGraphRecordVersionOf(hash))).toBe(true)
    })
})

describe("conceptGraphViewOf", () => {
    it("joins each bubble's lesson to its course and its live lab, and names a cluster with no English as null", () => {
        const record = graphRecordOf()
        const view = conceptGraphViewOf(
            record,
            new Map([["saga-compensation", "shop-giay"]]),
            new Set(["saga-compensation"]),
        )

        expect(view.clusters).toEqual([
            { id: "foundations", name: { vi: "Foundations vi", en: null }, free: false },
            { id: "consistency", name: { vi: "Consistency vi", en: "Consistency" }, free: false },
        ])
        expect(view.nodes).toEqual([
            {
                id: "request-lifecycle",
                term: "Request lifecycle",
                kind: "concept",
                clusterId: "foundations",
                summary: "Know which boxes a request passes through.",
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
                summary: "Compensate step by step when a later step fails.",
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
                summary: "Lock every party before committing together.",
                requires: ["request-lifecycle", "saga"],
                lessonId: null,
                courseId: null,
                available: false,
            },
        ])
    })
})

describe("cluster free flag", () => {
    const withFree = (flags: Record<string, unknown>): Record<string, unknown> => {
        const fixture = graphRecordOf()
        const clusters = fixture.clusters.map((each) =>
            each.id in flags ? { ...each, free: flags[each.id] } : each,
        )
        return { ...fixture, clusters }
    }

    it("answers free only for a cluster that says true; absent or malformed reads as false and never refuses the graph", () => {
        const record = graphRecordOf(withFree({ foundations: true, consistency: "yes" }))
        const view = conceptGraphViewOf(record, new Map(), new Set())

        expect(view.clusters.map((each) => [each.id, each.free])).toEqual([
            ["foundations", true],
            ["consistency", false],
        ])
    })

    it("frees every lesson a node of a free cluster names, and no other", () => {
        expect([...conceptGraphFreeLessonsOf(graphRecordOf(withFree({ consistency: true })))]).toEqual([
            "saga-compensation",
        ])
        expect(
            [...conceptGraphFreeLessonsOf(graphRecordOf(withFree({ foundations: true, consistency: true })))],
        ).toEqual(["checkout-request-lifecycle", "saga-compensation"])
        expect(conceptGraphFreeLessonsOf(graphRecordOf(withFree({}))).size).toBe(0)
    })
})
