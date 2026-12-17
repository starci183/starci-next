import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { courseRecordFixture } from "./course-case-view.policy.spec"
import { courseRecordCheckOf, courseRecordHashOf } from "./course-record.policy"
import { CourseSeedSet } from "./course-seed.service"
import { CourseCourseEntity } from "./persistence/entities/course-course.entity"

const KEY = "shop-giay"
const NOW = "2026-11-25T02:00:00.000Z"

const entityOf = (hash: string): CourseCourseEntity =>
    Object.assign(new CourseCourseEntity(), {
        courseId: KEY,
        version: hash.slice(0, 12),
        contentHash: hash,
        record: courseRecordFixture(),
        published: true,
        createdAt: new Date(NOW),
    })

describe("CourseSeedSet", () => {
    it("plans created when no live row exists and unchanged when content hash matches", async () => {
        const em = mockEntityManager()
        em.findOne.mockResolvedValue(null)
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseSeedSet)

        await expect(set.plan(KEY, courseRecordFixture())).resolves.toBe("created")

        const checked = courseRecordCheckOf(KEY, courseRecordFixture())
        if (checked.ok) {
            em.findOne.mockResolvedValue(entityOf(courseRecordHashOf(checked.record)))
            await expect(set.plan(KEY, courseRecordFixture())).resolves.toBe("unchanged")
        }
    })

    it("refuses invalid records and applies a new course record", async () => {
        const em = mockEntityManager()
        em.findOne.mockResolvedValue(null)
        em.find.mockResolvedValue([])
        em.save.mockResolvedValue(undefined)
        const tx = fakeTransaction(em)
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseSeedSet)

        await expect(set.plan("wrong-key", courseRecordFixture())).rejects.toMatchObject({
            code: CourseErrorCode.PayloadInvalid,
        })
        await expect(set.plan("wrong-key", courseRecordFixture())).rejects.toBeInstanceOf(CourseError)
        await expect(set.apply(KEY, courseRecordFixture())).resolves.toBe("created")
        expect(tx.committedWrites).toHaveLength(1)
    })

    it("lists published keys sorted and answers identityOf", async () => {
        const em = mockEntityManager()
        em.find.mockResolvedValue([
            Object.assign(new CourseCourseEntity(), { courseId: "b-course" }),
            Object.assign(new CourseCourseEntity(), { courseId: "a-course" }),
        ])
        em.findOne.mockResolvedValueOnce(entityOf("a".repeat(64))).mockResolvedValueOnce(null)
        const moduleRef = await Test.createTestingModule({
            providers: [
                CourseSeedSet,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        const set = moduleRef.get(CourseSeedSet)

        await expect(set.keys()).resolves.toEqual(["a-course", "b-course"])
        await expect(set.identityOf(KEY)).resolves.toBe(KEY)
        await expect(set.identityOf("missing")).resolves.toBeNull()
    })
})
