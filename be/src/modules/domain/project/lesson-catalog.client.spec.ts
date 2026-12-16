import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { LessonCatalogProjection } from "@modules/projections/lesson-catalog"
import { LessonCatalogClient } from "./lesson-catalog.client"

const LESSON = { id: "idempotent-retry", version: "v1", title: "Idempotency", topicId: "reliability" }

const build = async () => {
    const projection = mock<LessonCatalogProjection>()
    const moduleRef = await Test.createTestingModule({
        providers: [LessonCatalogClient, { provide: LessonCatalogProjection, useValue: projection }],
    }).compile()
    return { client: moduleRef.get(LessonCatalogClient), projection }
}

describe("LessonCatalogClient lessons", () => {
    it("reads the live lessons by id from the local lesson-catalog projection", async () => {
        const { client, projection } = await build()
        projection.lessons.mockResolvedValue(new Map([["idempotent-retry", LESSON]]))

        const lessons = await client.lessons({ locale: "en" })

        expect(lessons.get("idempotent-retry")).toEqual(LESSON)
        expect(projection.lessons).toHaveBeenCalledWith({ locale: "en" })
    })
})

describe("LessonCatalogClient rubricOf", () => {
    it("reads the rubric from the local lesson-catalog projection", async () => {
        const { client, projection } = await build()
        const rubric = {
            criteria: [{ id: "c1", criterion: "Names the key", expectedEvidence: "a key", misconception: "none" }],
        }
        projection.rubricOf.mockResolvedValue(rubric)

        await expect(client.rubricOf({ lesson: LESSON, locale: "en" })).resolves.toEqual(rubric)
        expect(projection.rubricOf).toHaveBeenCalledWith({ lesson: LESSON, locale: "en" })
    })

    it("returns no criteria when the projection has none", async () => {
        const { client, projection } = await build()
        projection.rubricOf.mockResolvedValue({ criteria: [] })

        await expect(client.rubricOf({ lesson: LESSON, locale: "vi" })).resolves.toEqual({ criteria: [] })
    })
})
