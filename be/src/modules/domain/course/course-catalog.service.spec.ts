import { mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { CourseErrorCode } from "./errors/course.error"
import { CourseCatalogService } from "./course-catalog.service"
import { conceptGraphRecordFixture, courseRecordFixture } from "./course-case-view.policy.spec"
import { CourseCaseMarkEntity } from "./persistence/entities/course-case-mark.entity"
import { CourseCaseRunEntity } from "./persistence/entities/course-case-run.entity"
import { CourseConceptGraphEntity } from "./persistence/entities/course-concept-graph.entity"
import { CourseCourseEntity } from "./persistence/entities/course-course.entity"
import { CourseLabEntity } from "./persistence/entities/course-lab.entity"

const KEY = "shop-giay"
const LEARNER = "b8099f0e-58c7-4685-8292-f3a49ec994b1"

const courseEntity = (
    courseId: string = KEY,
    record: Record<string, unknown> = courseRecordFixture(),
): CourseCourseEntity =>
    Object.assign(new CourseCourseEntity(), {
        courseId,
        version: "abc123def456",
        contentHash: "a".repeat(64),
        record,
        published: true,
    })

const labEntity = (): CourseLabEntity =>
    Object.assign(new CourseLabEntity(), {
        lessonId: "saga-compensation",
        version: "abc123def456",
        contentHash: "a".repeat(64),
        record: {
            allowedTerms: [{ id: "saga", term: "saga compensation" }],
            happy: [{ id: "h1" }, { id: "h2" }],
            unhappy: [{ id: "u1" }],
        },
        published: true,
    })

const markEntity = (lessonId: string, caseId: string, everGreen: boolean): CourseCaseMarkEntity =>
    Object.assign(new CourseCaseMarkEntity(), { learnerId: LEARNER, lessonId, caseId, everGreen })

const runEntity = (lessonId: string, caseId: string, status: string): CourseCaseRunEntity =>
    Object.assign(new CourseCaseRunEntity(), { learnerId: LEARNER, lessonId, caseId, status })

const graphEntity = (record: Record<string, unknown> = conceptGraphRecordFixture()): CourseConceptGraphEntity =>
    Object.assign(new CourseConceptGraphEntity(), {
        graphId: "essentials",
        version: "abc123def456",
        contentHash: "b".repeat(64),
        record,
        published: true,
    })

interface CatalogData {
    readonly courses?: ReadonlyArray<CourseCourseEntity>
    readonly course?: CourseCourseEntity | null
    readonly labs?: ReadonlyArray<CourseLabEntity>
    readonly marks?: ReadonlyArray<CourseCaseMarkEntity>
    readonly runs?: ReadonlyArray<CourseCaseRunEntity>
    readonly graph?: CourseConceptGraphEntity | null
}

interface CatalogWorld {
    readonly service: CourseCatalogService
    readonly find: jest.Mock
    readonly findOne: jest.Mock
}

const world = async (data: CatalogData): Promise<CatalogWorld> => {
    const em = mockEntityManager()
    em.find.mockImplementation((entity: unknown) => {
        if (entity === CourseCourseEntity) return Promise.resolve([...(data.courses ?? [])])
        if (entity === CourseLabEntity) return Promise.resolve([...(data.labs ?? [])])
        if (entity === CourseCaseMarkEntity) return Promise.resolve([...(data.marks ?? [])])
        if (entity === CourseCaseRunEntity) return Promise.resolve([...(data.runs ?? [])])
        return Promise.resolve([])
    })
    em.findOne.mockImplementation((entity: unknown) => {
        if (entity === CourseCourseEntity) return Promise.resolve(data.course ?? null)
        if (entity === CourseConceptGraphEntity) return Promise.resolve(data.graph ?? null)
        return Promise.resolve(null)
    })
    const moduleRef = await Test.createTestingModule({
        providers: [CourseCatalogService, { provide: CORE_ENTITY_MANAGER, useValue: em }],
    }).compile()
    return { service: moduleRef.get(CourseCatalogService), find: em.find, findOne: em.findOne }
}

const PROGRESS_DATA: Pick<CatalogData, "marks" | "runs"> = {
    marks: [markEntity("saga-compensation", "h1", true)],
    runs: [runEntity("saga-compensation", "h1", "green"), runEntity("saga-compensation", "h2", "red")],
}

describe("CourseCatalogService", () => {
    it("lists every live course with its lessons, asking for the labs of the lessons it names once", async () => {
        const { service, find } = await world({
            courses: [courseEntity()],
            labs: [labEntity()],
            ...PROGRESS_DATA,
        })

        const courses = await service.courses(LEARNER)

        expect(courses).toHaveLength(1)
        expect(courses[0]?.lessons.map((each) => [each.lessonId, each.conceptTerm, each.available])).toEqual([
            ["saga-compensation", "saga compensation", true],
            ["idempotency-key", "idempotency-key", false],
        ])
        expect(find).toHaveBeenCalledWith(CourseLabEntity, expect.anything())
    })

    it("answers the learner's progress on each live lab from two reads across all of them, null without a lab", async () => {
        const { service, find } = await world({
            courses: [courseEntity()],
            labs: [labEntity()],
            ...PROGRESS_DATA,
        })

        const courses = await service.courses(LEARNER)

        expect(courses[0]?.lessons.map((each) => [each.lessonId, each.progress])).toEqual([
            ["saga-compensation", { state: "IN_PROGRESS", passed: 1, total: 3 }],
            ["idempotency-key", null],
        ])
        expect(find).toHaveBeenCalledWith(CourseCaseMarkEntity, expect.anything())
        expect(find).toHaveBeenCalledWith(CourseCaseRunEntity, expect.anything())
    })

    it("asks no progress when no lesson has a live lab", async () => {
        const { service, find } = await world({ courses: [courseEntity()], labs: [] })

        const courses = await service.courses(LEARNER)

        expect(courses[0]?.lessons.every((each) => each.progress === null)).toBe(true)
        expect(find).toHaveBeenCalledTimes(2)
    })

    it("lists the courses in the graph's teaching order, a record without an order last, never by id", async () => {
        const rowOf = (id: string, order: unknown): CourseCourseEntity =>
            courseEntity(id, { ...courseRecordFixture(), id, ...(order === undefined ? {} : { order }) })
        const { service } = await world({
            courses: [
                rowOf("atomic-update", 10),
                rowOf("broken-order", "first"),
                rowOf("no-order", undefined),
                rowOf("request-lifecycle", 1),
            ],
            labs: [],
        })

        const courses = await service.courses(LEARNER)

        expect(courses.map((each) => [each.courseId, each.order])).toEqual([
            ["request-lifecycle", 1],
            ["atomic-update", 10],
            ["broken-order", null],
            ["no-order", null],
        ])
    })
})

describe("CourseCatalogService detail and conceptGraph", () => {
    it("answers an empty catalog without asking for labs, and leaves out a stored record that no longer reads", async () => {
        const none = await world({ courses: [] })
        await expect(none.service.courses(LEARNER)).resolves.toEqual([])
        expect(none.find).toHaveBeenCalledTimes(1)

        const broken = await world({ courses: [courseEntity(KEY, { id: KEY })] })
        await expect(broken.service.courses(LEARNER)).resolves.toEqual([])
    })

    it("reads one course with the system map of its intro", async () => {
        const { service } = await world({
            course: courseEntity(),
            labs: [labEntity()],
            ...PROGRESS_DATA,
        })

        const course = await service.course(KEY, LEARNER)

        expect(course.courseId).toBe(KEY)
        expect(course.lessons[0]).toMatchObject({
            available: true,
            progress: { state: "IN_PROGRESS", passed: 1, total: 3 },
        })
        expect(course.system.nodes).toHaveLength(3)
        expect(course.system.edges).toHaveLength(2)
    })

    it("refuses an unknown course, an id that is no slug and a stored record that no longer reads as COURSE_NOT_FOUND", async () => {
        const unknown = await world({ course: null })
        await expect(unknown.service.course("nope", LEARNER)).rejects.toMatchObject({ code: CourseErrorCode.NotFound })

        const bad = await world({})
        await expect(bad.service.course("Not A Slug", LEARNER)).rejects.toMatchObject({
            code: CourseErrorCode.NotFound,
        })
        expect(bad.findOne).not.toHaveBeenCalled()

        const broken = await world({ course: courseEntity(KEY, { id: KEY }) })
        await expect(broken.service.course(KEY, LEARNER)).rejects.toMatchObject({ code: CourseErrorCode.NotFound })
    })

    describe("conceptGraph", () => {
        it("answers the clusters and bubbles, each lesson joined to the live course that holds it and its live lab", async () => {
            const { service, findOne } = await world({
                graph: graphEntity(),
                courses: [courseEntity(), courseEntity("broken", { id: "broken" })],
                labs: [labEntity()],
            })

            const graph = await service.conceptGraph()

            expect(findOne).toHaveBeenCalledWith(CourseConceptGraphEntity, {
                where: { graphId: "essentials", published: true },
            })
            expect(graph.clusters.map((each) => each.id)).toEqual(["foundations", "consistency"])
            expect(graph.nodes.map((each) => [each.id, each.lessonId, each.courseId, each.available])).toEqual([
                ["request-lifecycle", "checkout-request-lifecycle", null, false],
                ["saga", "saga-compensation", KEY, true],
                ["two-phase-commit", null, null, false],
            ])
        })

        it("refuses as COURSE_CONCEPT_GRAPH_NOT_FOUND when no graph is live or the stored one no longer reads", async () => {
            const none = await world({ graph: null })
            await expect(none.service.conceptGraph()).rejects.toMatchObject({
                code: CourseErrorCode.ConceptGraphNotFound,
            })

            const broken = await world({ graph: graphEntity({ nodes: [] }) })
            await expect(broken.service.conceptGraph()).rejects.toMatchObject({
                code: CourseErrorCode.ConceptGraphNotFound,
            })
        })
    })
})
