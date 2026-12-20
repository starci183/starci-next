import { Test } from "@nestjs/testing"
import { NoLessonsClient } from "./no-lessons.client"
import type { CatalogParams, RubricRequest } from "./project-params.contracts"

const build = async (): Promise<NoLessonsClient> => {
    const moduleRef = await Test.createTestingModule({ providers: [NoLessonsClient] }).compile()
    return moduleRef.get(NoLessonsClient)
}

describe("NoLessonsClient", () => {
    it("answers an empty lesson map and an empty rubric when no projection is bound", async () => {
        const client = await build()
        const catalog: CatalogParams = { locale: "vi" }
        const rubric: RubricRequest = {
            lesson: { id: "outbox", version: "v1", title: "Outbox", topicId: "messaging" },
            locale: "vi",
        }

        const lessons = await client.lessons(catalog)

        expect(lessons.size).toBe(0)
        await expect(client.rubricOf(rubric)).resolves.toEqual({ criteria: [] })
    })
})
