import { mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonLinkService } from "./lesson-link.service"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"

const makeVersion = (lessonId: string, topic: string, moduleSlug: string, title: string): LessonVersionEntity =>
    Object.assign(new LessonVersionEntity(), {
        lessonId,
        topic,
        sourceKey: `c/modules/${moduleSlug}/contents/${lessonId}`,
        titles: { vi: title, en: title },
    })

const build = async (versions: ReadonlyArray<LessonVersionEntity>) => {
    const em = mockEntityManager()
    queueQueryBuilders(em, [{ getMany: versions }])
    const moduleRef = await Test.createTestingModule({
        providers: [LessonLinkService, { provide: CORE_ENTITY_MANAGER, useValue: em }],
    }).compile()
    return { service: moduleRef.get(LessonLinkService), em }
}

describe("LessonLinkService ofModules", () => {
    it("groups the live lessons by the module slug they came from, titled in the locale", async () => {
        const { service } = await build([
            makeVersion("a", "t1", "0-core", "A"),
            makeVersion("b", "t1", "0-core", "B"),
            makeVersion("c", "t2", "1-data", "C"),
        ])

        await expect(service.ofModules(["0-core", "1-data", "2-none"], "vi")).resolves.toEqual({
            "0-core": [
                { lessonId: "a", topic: "t1", title: "A" },
                { lessonId: "b", topic: "t1", title: "B" },
            ],
            "1-data": [{ lessonId: "c", topic: "t2", title: "C" }],
        })
    })

    it("asks the database nothing when no module is named", async () => {
        const { service, em } = await build([])

        await expect(service.ofModules([], "en")).resolves.toEqual({})
        expect(em.createQueryBuilder).not.toHaveBeenCalled()
    })
})
