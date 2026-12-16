import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { CourseErrorCode } from "./errors/course.error"
import { labFilesRecordFixture } from "./course-case-view.policy.spec"
import { CourseLabFilesSeedSet } from "./course-lab-files-seed.service"
import { CourseLabFileEntity } from "./persistence/entities/course-lab-file.entity"

const KEY = "saga-compensation"
const NOW = "2026-11-25T02:00:00.000Z"

describe("CourseLabFilesSeedSet", () => {
    it("plans and applies a valid lab files record and refuses key mismatch", async () => {
        const em = mockEntityManager()
        em.findOne.mockResolvedValue(null)
        em.find.mockResolvedValue([])
        em.save.mockResolvedValue(undefined)
        const tx = fakeTransaction(em)
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseLabFilesSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseLabFilesSeedSet)

        expect(set.set).toBe("essentials-lab-files")
        await expect(set.plan(KEY, labFilesRecordFixture())).resolves.toBe("created")
        await expect(set.apply(KEY, labFilesRecordFixture())).resolves.toBe("created")
        await expect(set.plan("other-lesson", labFilesRecordFixture())).rejects.toMatchObject({
            code: CourseErrorCode.PayloadInvalid,
        })
        expect(tx.committedWrites).toHaveLength(1)
    })

    it("lists published lab file lesson keys in sorted order", async () => {
        const em = mockEntityManager()
        em.find.mockResolvedValue([
            Object.assign(new CourseLabFileEntity(), { lessonId: "saga-compensation" }),
            Object.assign(new CourseLabFileEntity(), { lessonId: "atomic-update" }),
        ])
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseLabFilesSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseLabFilesSeedSet)

        await expect(set.keys()).resolves.toEqual(["atomic-update", "saga-compensation"])
    })
})
