import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { CourseErrorCode } from "./errors/course.error"
import { COURSE_CONCEPT_GRAPH_KEY } from "./course-concept-graph.contracts"
import { conceptGraphRecordFixture } from "./course-case-view.policy.spec"
import { CourseConceptGraphSeedSet } from "./course-concept-graph-seed.service"
import { CourseConceptGraphEntity } from "./persistence/entities/course-concept-graph.entity"

const NOW = "2026-11-25T02:00:00.000Z"

describe("CourseConceptGraphSeedSet", () => {
    it("plans and applies the essentials concept graph and refuses other keys", async () => {
        const em = mockEntityManager()
        em.findOne.mockResolvedValue(null)
        em.find.mockResolvedValue([])
        em.save.mockResolvedValue(undefined)
        const tx = fakeTransaction(em)
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseConceptGraphSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseConceptGraphSeedSet)

        expect(set.set).toBe("essentials-concept-graph")
        await expect(set.plan(COURSE_CONCEPT_GRAPH_KEY, conceptGraphRecordFixture())).resolves.toBe("created")
        await expect(set.apply(COURSE_CONCEPT_GRAPH_KEY, conceptGraphRecordFixture())).resolves.toBe("created")
        await expect(set.plan("other-graph", conceptGraphRecordFixture())).rejects.toMatchObject({
            code: CourseErrorCode.PayloadInvalid,
        })
        expect(tx.committedWrites).toHaveLength(1)
    })

    it("lists published concept graph keys", async () => {
        const em = mockEntityManager()
        em.find.mockResolvedValue([
            Object.assign(new CourseConceptGraphEntity(), { graphId: COURSE_CONCEPT_GRAPH_KEY }),
        ])
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseConceptGraphSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseConceptGraphSeedSet)

        await expect(set.keys()).resolves.toEqual([COURSE_CONCEPT_GRAPH_KEY])
    })
})
