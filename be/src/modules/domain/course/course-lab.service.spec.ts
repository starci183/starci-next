import { mock, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LearnerEntitlementsProjection } from "@modules/projections/learner-entitlements"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { CourseErrorCode } from "./errors/course.error"
import { CourseLabService } from "./course-lab.service"
import { conceptGraphRecordFixture, labRecordFixture } from "./course-lab.testing"
import {
    SELECT_CASE_MARKS,
    SELECT_LATEST_CASE_RUNS,
    SELECT_PUBLISHED_CONCEPT_GRAPH,
    SELECT_PUBLISHED_LAB,
} from "./persistence/course.sql"

const LEARNER = "b8099f0e-58c7-4685-8292-f3a49ec994b1"
const LESSON = "saga-compensation"

const world = async (
    live: ReadonlyArray<unknown>,
    marks: ReadonlyArray<unknown> = [],
    graph: ReadonlyArray<unknown> = [],
) => {
    const entitlement = mock<LearnerEntitlementsProjection>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(true)
    const em = mockEntityManager({
        query: [
            [SELECT_PUBLISHED_LAB, live],
            [SELECT_CASE_MARKS, marks],
            [SELECT_LATEST_CASE_RUNS, []],
            [SELECT_PUBLISHED_CONCEPT_GRAPH, graph],
        ],
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            CourseLabService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: LearnerEntitlementsProjection, useValue: entitlement },
        ],
    }).compile()
    return { service: moduleRef.get(CourseLabService), entitlement, em }
}

/** The live graph row: the fixture with its `consistency` cluster (Saga's) marked free or not. */
const graphRow = (free: unknown) => {
    const record = conceptGraphRecordFixture()
    const clusters = (record.clusters as Array<Record<string, unknown>>).map((each) =>
        each.id === "consistency" ? { ...each, free } : each,
    )
    return [
        {
            graph_id: "essentials",
            version: "abc123def456",
            content_hash: "b".repeat(64),
            record: { ...record, clusters },
        },
    ]
}

const liveRow = [{ version: "abc123def456", content_hash: "a".repeat(64), record: labRecordFixture() }]

describe("CourseLabService", () => {
    it("reads the live lab and nothing for a lesson without one or an id that is not a slug", async () => {
        const held = await world(liveRow)
        await expect(held.service.live(LESSON)).resolves.toMatchObject({
            version: "abc123def456",
            record: { lessonId: LESSON },
        })
        await expect(held.service.live("Not A Slug")).resolves.toBeNull()

        const none = await world([])
        await expect(none.service.live(LESSON)).resolves.toBeNull()
    })

    it("treats a stored record that no longer reads as lab@2 as no lab", async () => {
        const { service } = await world([
            { version: "abc123def456", content_hash: "a".repeat(64), record: { lessonId: LESSON } },
        ])

        await expect(service.live(LESSON)).resolves.toBeNull()
    })

    it("needs the entitlement question's yes, or a free lesson, before it reads the lab", async () => {
        const { service, entitlement, em } = await world(liveRow)
        entitlement.getHasActiveEntitlement.mockResolvedValue(false)

        await expect(service.readable(LEARNER, LESSON)).rejects.toMatchObject({ code: CourseErrorCode.PremiumRequired })

        expect(entitlement.getHasActiveEntitlement).toHaveBeenCalledWith(LEARNER)
        expect(em.query).toHaveBeenCalledTimes(1)
        expect(em.query).toHaveBeenCalledWith(SELECT_PUBLISHED_CONCEPT_GRAPH, ["essentials"])
    })

    it("opens the lab of a lesson whose concept stands in a free cluster to a learner without Premium", async () => {
        const open = await world(liveRow, [], graphRow(true))
        open.entitlement.getHasActiveEntitlement.mockResolvedValue(false)
        await expect(open.service.readable(LEARNER, LESSON)).resolves.toMatchObject({ record: { lessonId: LESSON } })
        await expect(open.service.free(LESSON)).resolves.toBe(true)
        // A lesson the graph places in a cluster that is not free, or does not place at all, stays Premium.
        await expect(open.service.free("checkout-request-lifecycle")).resolves.toBe(false)
        await expect(open.service.free("unknown-lesson")).resolves.toBe(false)
        await expect(open.service.free("Not A Slug")).resolves.toBe(false)

        for (const flag of [false, "yes", undefined]) {
            const closed = await world(liveRow, [], graphRow(flag))
            closed.entitlement.getHasActiveEntitlement.mockResolvedValue(false)
            await expect(closed.service.readable(LEARNER, LESSON)).rejects.toMatchObject({
                code: CourseErrorCode.PremiumRequired,
            })
        }

        const broken = await world(liveRow, [], [{ graph_id: "essentials", record: { nodes: [] } }])
        await expect(broken.service.free(LESSON)).resolves.toBe(false)
    })

    it("never reads the graph for a learner the entitlement question already opens", async () => {
        const { service, em } = await world(liveRow)

        await expect(service.mayOpen(LEARNER, LESSON)).resolves.toBe(true)

        expect(em.query).not.toHaveBeenCalled()
    })

    it("answers not found for a lesson without a lab and for an id that is not a slug", async () => {
        const { service } = await world([])

        await expect(service.readable(LEARNER, LESSON)).rejects.toMatchObject({ code: CourseErrorCode.LessonNotFound })
        await expect(service.readable(LEARNER, "../etc")).rejects.toMatchObject({
            code: CourseErrorCode.LessonNotFound,
        })
    })

    it("projects the lab with the hint texts of the levels the learner opened", async () => {
        const { service } = await world(liveRow, [{ case_id: "u1", hints_opened: 1, ever_green: false }])

        const view = await service.lessonView(LEARNER, LESSON, "vi")

        expect(view.version).toBe("abc123def456")
        expect(view.unhappy[0]?.hints).toEqual([
            { level: 1, text: "gợi ý 1", unlocked: true },
            { level: 2, text: null, unlocked: false },
            { level: 3, text: null, unlocked: false },
        ])
    })
})
