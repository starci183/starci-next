import { mockEntityManager } from "@starci/jest-preset"
import { CourseErrorCode } from "./errors/course.error"
import { CourseCatalogService } from "./course-catalog.service"
import { conceptGraphRecordFixture, courseRecordFixture } from "./course-lab.testing"
import {
    SELECT_LAB_TERMS,
    SELECT_LEARNER_CASE_MARKS,
    SELECT_LEARNER_LATEST_RUNS,
    SELECT_PUBLISHED_CONCEPT_GRAPH,
    SELECT_PUBLISHED_COURSE,
    SELECT_PUBLISHED_COURSES,
    SELECT_PUBLISHED_LAB_IDS,
} from "./persistence/course.sql"

const KEY = "shop-giay"
const LEARNER = "b8099f0e-58c7-4685-8292-f3a49ec994b1"
const courseRow = { course_id: KEY, version: "abc123def456", content_hash: "a".repeat(64), record: courseRecordFixture() }
const labRow = {
    lesson_id: "saga-compensation",
    allowed_terms: [{ id: "saga", term: "saga bù trừ" }],
    case_ids: ["h1", "h2", "u1"],
}

/** The learner's stored facts of the saga lab: h1 green once and on its newest run, h2 red. */
const progressQueries = [
    [SELECT_LEARNER_CASE_MARKS, [{ lesson_id: "saga-compensation", case_id: "h1", ever_green: true }]],
    [
        SELECT_LEARNER_LATEST_RUNS,
        [
            { lesson_id: "saga-compensation", case_id: "h1", status: "green" },
            { lesson_id: "saga-compensation", case_id: "h2", status: "red" },
        ],
    ],
] as const

const world = (query: ReadonlyArray<readonly [string, unknown]>) => {
    const em = mockEntityManager({ query })
    return { service: new CourseCatalogService(em), em }
}

describe("CourseCatalogService", () => {
    it("lists every live course with its lessons, asking for the labs of the lessons it names once", async () => {
        const { service, em } = world([
            [SELECT_PUBLISHED_COURSES, [courseRow]],
            [SELECT_LAB_TERMS, [labRow]],
            ...progressQueries,
        ])

        const courses = await service.courses(LEARNER)

        expect(courses).toHaveLength(1)
        expect(courses[0]?.lessons.map((each) => [each.lessonId, each.conceptTerm, each.available])).toEqual([
            ["saga-compensation", "saga bù trừ", true],
            ["idempotency-key", "idempotency-key", false],
        ])
        expect(em.query).toHaveBeenCalledWith(SELECT_LAB_TERMS, [["saga-compensation", "idempotency-key"]])
    })

    it("answers the learner's progress on each live lab from two reads across all of them, null without a lab", async () => {
        const { service, em } = world([
            [SELECT_PUBLISHED_COURSES, [courseRow]],
            [SELECT_LAB_TERMS, [labRow]],
            ...progressQueries,
        ])

        const courses = await service.courses(LEARNER)

        expect(courses[0]?.lessons.map((each) => [each.lessonId, each.progress])).toEqual([
            ["saga-compensation", { state: "IN_PROGRESS", passed: 1, total: 3 }],
            ["idempotency-key", null],
        ])
        expect(em.query).toHaveBeenCalledWith(SELECT_LEARNER_CASE_MARKS, [LEARNER, ["saga-compensation"]])
        expect(em.query).toHaveBeenCalledWith(SELECT_LEARNER_LATEST_RUNS, [LEARNER, ["saga-compensation"]])
    })

    it("asks no progress when no lesson has a live lab", async () => {
        const { service, em } = world([
            [SELECT_PUBLISHED_COURSES, [courseRow]],
            [SELECT_LAB_TERMS, []],
        ])

        const courses = await service.courses(LEARNER)

        expect(courses[0]?.lessons.every((each) => each.progress === null)).toBe(true)
        expect(em.query).toHaveBeenCalledTimes(2)
    })

    it("lists the courses in the graph's teaching order, a record without an order last, never by id", async () => {
        const rowOf = (id: string, order: unknown) => ({
            ...courseRow,
            course_id: id,
            record: { ...courseRecordFixture(), id, ...(order === undefined ? {} : { order }) },
        })
        const { service } = world([
            [SELECT_PUBLISHED_COURSES, [rowOf("atomic-update", 10), rowOf("broken-order", "first"), rowOf("no-order", undefined), rowOf("request-lifecycle", 1)]],
            [SELECT_LAB_TERMS, []],
        ])

        const courses = await service.courses(LEARNER)

        expect(courses.map((each) => [each.courseId, each.order])).toEqual([
            ["request-lifecycle", 1],
            ["atomic-update", 10],
            ["broken-order", null],
            ["no-order", null],
        ])
    })

    it("answers an empty catalog without asking for labs, and leaves out a stored record that no longer reads", async () => {
        const none = world([[SELECT_PUBLISHED_COURSES, []]])
        await expect(none.service.courses(LEARNER)).resolves.toEqual([])
        expect(none.em.query).toHaveBeenCalledTimes(1)

        const broken = world([[SELECT_PUBLISHED_COURSES, [{ ...courseRow, record: { id: KEY } }]]])
        await expect(broken.service.courses(LEARNER)).resolves.toEqual([])
    })

    it("reads one course with the system map of its intro", async () => {
        const { service } = world([
            [SELECT_PUBLISHED_COURSE, [courseRow]],
            [SELECT_LAB_TERMS, [labRow]],
            ...progressQueries,
        ])

        const course = await service.course(KEY, LEARNER)

        expect(course.courseId).toBe(KEY)
        expect(course.lessons[0]).toMatchObject({ available: true, progress: { state: "IN_PROGRESS", passed: 1, total: 3 } })
        expect(course.system.nodes).toHaveLength(3)
        expect(course.system.edges).toHaveLength(2)
    })

    it("refuses an unknown course, an id that is no slug and a stored record that no longer reads as COURSE_NOT_FOUND", async () => {
        const unknown = world([[SELECT_PUBLISHED_COURSE, []]])
        await expect(unknown.service.course("nope", LEARNER)).rejects.toMatchObject({ code: CourseErrorCode.NotFound })

        const bad = world([])
        await expect(bad.service.course("Not A Slug", LEARNER)).rejects.toMatchObject({ code: CourseErrorCode.NotFound })
        expect(bad.em.query).not.toHaveBeenCalled()

        const broken = world([[SELECT_PUBLISHED_COURSE, [{ ...courseRow, record: { id: KEY } }]]])
        await expect(broken.service.course(KEY, LEARNER)).rejects.toMatchObject({ code: CourseErrorCode.NotFound })
    })

    describe("conceptGraph", () => {
        const graphRow = { graph_id: "essentials", version: "abc123def456", content_hash: "b".repeat(64), record: conceptGraphRecordFixture() }

        it("answers the clusters and bubbles, each lesson joined to the live course that holds it and its live lab", async () => {
            const { service, em } = world([
                [SELECT_PUBLISHED_CONCEPT_GRAPH, [graphRow]],
                [SELECT_PUBLISHED_COURSES, [courseRow, { ...courseRow, course_id: "broken", record: { id: "broken" } }]],
                [SELECT_PUBLISHED_LAB_IDS, [{ lesson_id: "saga-compensation" }]],
            ])

            const graph = await service.conceptGraph()

            expect(em.query).toHaveBeenCalledWith(SELECT_PUBLISHED_CONCEPT_GRAPH, ["essentials"])
            expect(graph.clusters.map((each) => each.id)).toEqual(["foundations", "consistency"])
            expect(graph.nodes.map((each) => [each.id, each.lessonId, each.courseId, each.available])).toEqual([
                ["request-lifecycle", "checkout-request-lifecycle", null, false],
                ["saga", "saga-compensation", KEY, true],
                ["two-phase-commit", null, null, false],
            ])
        })

        it("refuses as COURSE_CONCEPT_GRAPH_NOT_FOUND when no graph is live or the stored one no longer reads", async () => {
            const none = world([[SELECT_PUBLISHED_CONCEPT_GRAPH, []]])
            await expect(none.service.conceptGraph()).rejects.toMatchObject({ code: CourseErrorCode.ConceptGraphNotFound })

            const broken = world([[SELECT_PUBLISHED_CONCEPT_GRAPH, [{ ...graphRow, record: { nodes: [] } }]]])
            await expect(broken.service.conceptGraph()).rejects.toMatchObject({ code: CourseErrorCode.ConceptGraphNotFound })
        })
    })
})
