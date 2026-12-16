import { mock, mockEntityManager } from "@starci/jest-preset"
import type { MockOf } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonEntitlementService } from "@modules/domain/lesson"
import { CourseErrorCode } from "./errors/course.error"
import { CourseLabService } from "./course-lab.service"
import { conceptGraphRecordFixture, labRecordFixture } from "./course-case-view.policy.spec"
import { CourseCaseMarkEntity } from "./persistence/entities/course-case-mark.entity"
import { CourseCaseRunEntity } from "./persistence/entities/course-case-run.entity"
import { CourseConceptGraphEntity } from "./persistence/entities/course-concept-graph.entity"
import { CourseLabEntity } from "./persistence/entities/course-lab.entity"

const LEARNER = "b8099f0e-58c7-4685-8292-f3a49ec994b1"
const LESSON = "saga-compensation"

const labEntity = (record: Record<string, unknown> = labRecordFixture()): CourseLabEntity =>
    Object.assign(new CourseLabEntity(), {
        lessonId: LESSON,
        version: "abc123def456",
        contentHash: "a".repeat(64),
        record,
        published: true,
    })

const markEntity = (caseId: string, hintsOpened: number, everGreen: boolean): CourseCaseMarkEntity =>
    Object.assign(new CourseCaseMarkEntity(), {
        learnerId: LEARNER,
        lessonId: LESSON,
        caseId,
        hintsOpened,
        everGreen,
        solutionOpened: false,
        predictedOption: null,
        hintOpenedAt: null,
        assisted: false,
    })

const graphEntity = (free: unknown): CourseConceptGraphEntity => {
    const record = conceptGraphRecordFixture()
    const rawClusters = Array.isArray(record.clusters) ? record.clusters : []
    const clusters = rawClusters.map((each: Record<string, unknown>) =>
        each.id === "consistency" ? { ...each, free } : each,
    )
    return Object.assign(new CourseConceptGraphEntity(), {
        graphId: "essentials",
        version: "abc123def456",
        contentHash: "b".repeat(64),
        record: { ...record, clusters },
        published: true,
    })
}

interface LabWorld {
    readonly service: CourseLabService
    readonly entitlement: MockOf<LessonEntitlementService>
    readonly findOne: jest.Mock
}

const world = async (
    live: CourseLabEntity | null,
    marks: ReadonlyArray<CourseCaseMarkEntity> = [],
    graph: CourseConceptGraphEntity | null = null,
): Promise<LabWorld> => {
    const entitlement = mock<LessonEntitlementService>()
    entitlement.hasActiveEntitlement.mockResolvedValue(true)
    const em = mockEntityManager()
    em.findOne.mockImplementation((entity: unknown) => {
        if (entity === CourseLabEntity) return Promise.resolve(live)
        if (entity === CourseConceptGraphEntity) return Promise.resolve(graph)
        return Promise.resolve(null)
    })
    em.find.mockImplementation((entity: unknown) => {
        if (entity === CourseCaseMarkEntity) return Promise.resolve([...marks])
        if (entity === CourseCaseRunEntity) return Promise.resolve([])
        return Promise.resolve([])
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            CourseLabService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: LessonEntitlementService, useValue: entitlement },
        ],
    }).compile()
    return { service: moduleRef.get(CourseLabService), entitlement, findOne: em.findOne }
}

describe("CourseLabService", () => {
    it("reads the live lab and nothing for a lesson without one or an id that is not a slug", async () => {
        const held = await world(labEntity())
        await expect(held.service.live(LESSON)).resolves.toMatchObject({
            version: "abc123def456",
            record: { lessonId: LESSON },
        })
        await expect(held.service.live("Not A Slug")).resolves.toBeNull()

        const none = await world(null)
        await expect(none.service.live(LESSON)).resolves.toBeNull()
    })

    it("treats a stored record that no longer reads as lab@2 as no lab", async () => {
        const { service } = await world(labEntity({ lessonId: LESSON }))
        await expect(service.live(LESSON)).resolves.toBeNull()
    })

    it("needs the entitlement question's yes, or a free lesson, before it reads the lab", async () => {
        const { service, entitlement, findOne } = await world(labEntity())
        entitlement.hasActiveEntitlement.mockResolvedValue(false)

        await expect(service.readable(LEARNER, LESSON)).rejects.toMatchObject({
            code: CourseErrorCode.PremiumRequired,
        })

        expect(entitlement.hasActiveEntitlement).toHaveBeenCalledWith(LEARNER)
        expect(findOne).toHaveBeenCalledTimes(1)
        expect(findOne).toHaveBeenCalledWith(CourseConceptGraphEntity, {
            where: { graphId: "essentials", published: true },
        })
    })

    it("opens the lab of a lesson whose concept stands in a free cluster to a learner without Premium", async () => {
        const open = await world(labEntity(), [], graphEntity(true))
        open.entitlement.hasActiveEntitlement.mockResolvedValue(false)
        await expect(open.service.readable(LEARNER, LESSON)).resolves.toMatchObject({ record: { lessonId: LESSON } })
        await expect(open.service.free(LESSON)).resolves.toBe(true)
        await expect(open.service.free("checkout-request-lifecycle")).resolves.toBe(false)
        await expect(open.service.free("unknown-lesson")).resolves.toBe(false)
        await expect(open.service.free("Not A Slug")).resolves.toBe(false)
    })
})

describe("CourseLabService access and projection", () => {
    it("keeps a cluster closed when free is not boolean true or the stored graph is malformed", async () => {
        for (const flag of [false, "yes", undefined]) {
            const closed = await world(labEntity(), [], graphEntity(flag))
            closed.entitlement.hasActiveEntitlement.mockResolvedValue(false)
            await expect(closed.service.readable(LEARNER, LESSON)).rejects.toMatchObject({
                code: CourseErrorCode.PremiumRequired,
            })
        }

        const broken = await world(
            labEntity(),
            [],
            Object.assign(new CourseConceptGraphEntity(), {
                graphId: "essentials",
                record: { nodes: [] },
                published: true,
            }),
        )
        await expect(broken.service.free(LESSON)).resolves.toBe(false)
    })

    it("never reads the graph for a learner the entitlement question already opens", async () => {
        const { service, findOne } = await world(labEntity())
        await expect(service.mayOpen(LEARNER, LESSON)).resolves.toBe(true)
        expect(findOne).not.toHaveBeenCalled()
    })

    it("answers not found for a lesson without a lab and for an id that is not a slug", async () => {
        const { service } = await world(null)
        await expect(service.readable(LEARNER, LESSON)).rejects.toMatchObject({ code: CourseErrorCode.LessonNotFound })
        await expect(service.readable(LEARNER, "../etc")).rejects.toMatchObject({
            code: CourseErrorCode.LessonNotFound,
        })
    })

    it("projects the lab with the hint texts of the levels the learner opened", async () => {
        const { service } = await world(labEntity(), [markEntity("u1", 1, false)])
        const view = await service.lessonView(LEARNER, LESSON, "vi")

        expect(view.version).toBe("abc123def456")
        expect(view.unhappy[0]?.hints).toEqual([
            { level: 1, text: "hint 1 vi", unlocked: true },
            { level: 2, text: null, unlocked: false },
            { level: 3, text: null, unlocked: false },
        ])
    })
})
