import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { CourseErrorCode } from "./errors/course.error"
import { labRecordFixture } from "./course-case-view.policy.spec"
import { CourseLabSeedSet } from "./course-lab-seed.service"
import { CourseLabEntity } from "./persistence/entities/course-lab.entity"

const KEY = "saga-compensation"
const NOW = "2026-11-25T02:00:00.000Z"

describe("CourseLabSeedSet", () => {
    it("plans and applies a valid lab record and refuses key mismatch", async () => {
        const em = mockEntityManager()
        em.findOne.mockResolvedValue(null)
        em.find.mockResolvedValue([])
        em.save.mockResolvedValue(undefined)
        const tx = fakeTransaction(em)
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseLabSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseLabSeedSet)

        expect(set.set).toBe("essentials-labs")
        await expect(set.plan(KEY, labRecordFixture())).resolves.toBe("created")
        await expect(set.apply(KEY, labRecordFixture())).resolves.toBe("created")
        await expect(set.plan("other-lesson", labRecordFixture())).rejects.toMatchObject({
            code: CourseErrorCode.PayloadInvalid,
        })
        expect(tx.committedWrites).toHaveLength(1)
    })

    it("lists published lab lesson keys in sorted order", async () => {
        const em = mockEntityManager()
        em.find.mockResolvedValue([
            Object.assign(new CourseLabEntity(), { lessonId: "saga-compensation" }),
            Object.assign(new CourseLabEntity(), { lessonId: "idempotency-key" }),
        ])
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseLabSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseLabSeedSet)

        await expect(set.keys()).resolves.toEqual(["idempotency-key", "saga-compensation"])
    })
})
