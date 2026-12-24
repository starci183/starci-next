import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { criteriaOf } from "./lesson-rubric.policy"
import type { ProjectLessonPort } from "./project-lesson.port"

/** The token the testing module provides the function under. */
const SUBJECT_TOKEN: unique symbol = Symbol("project.lesson-rubric")

const LESSON = { id: "outbox", version: "v1", title: "Outbox", topicId: "messaging" }

const build = async () => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: SUBJECT_TOKEN, useValue: criteriaOf }],
    }).compile()
    return { subject: moduleRef.get<typeof criteriaOf>(SUBJECT_TOKEN), lessons: mock<ProjectLessonPort>() }
}

describe("criteriaOf", () => {
    it("answers none for a concept without a lesson and asks nobody", async () => {
        const { subject, lessons } = await build()

        await expect(subject(lessons, undefined, "vi")).resolves.toEqual([])
        expect(lessons.rubricOf).not.toHaveBeenCalled()
    })

    it("refuses a rubric the source does not know instead of reading it as none", async () => {
        const { subject, lessons } = await build()
        lessons.rubricOf.mockResolvedValue(null)

        await expect(subject(lessons, LESSON, "vi")).rejects.toMatchObject({ code: "PROJECT_LESSON_UNAVAILABLE" })
    })
})
