import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager, type MockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonCatalogProjection } from "./lesson-catalog.projection"
import { LessonCatalogProjectionEntity } from "./lesson-catalog.projection-entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const EVENT_ID = "22222222-2222-4222-8222-222222222222"

const build = async (em: MockEntityManager) => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            LessonCatalogProjection,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return moduleRef.get(LessonCatalogProjection)
}

const row = (lessonId: string, titles: Readonly<Record<string, string>>): LessonCatalogProjectionEntity =>
    Object.assign(new LessonCatalogProjectionEntity(), {
        id: "33333333-3333-4333-8333-333333333333",
        lessonId,
        version: "v2",
        topic: "http",
        category: "backend",
        difficulty: "medium",
        titles,
        status: "published",
        sourceEventId: null,
        updatedAt: NOW,
    })

describe("LessonCatalogProjection recomputeCatalog", () => {
    it("upserts the catalog row keyed by lesson, stamped with the clock", async () => {
        const em = mockEntityManager({ upsert: [LessonCatalogProjectionEntity, {}] })
        const projection = await build(em)

        await projection.recomputeCatalog({
            lessonId: "lesson-1",
            version: "v2",
            topic: "http",
            category: "backend",
            difficulty: "medium",
            titles: { en: "Caching" },
            status: "published",
            sourceEventId: EVENT_ID,
        })

        expect(em.upsert).toHaveBeenCalledWith(
            LessonCatalogProjectionEntity,
            {
                lessonId: "lesson-1",
                version: "v2",
                topic: "http",
                category: "backend",
                difficulty: "medium",
                titles: { en: "Caching" },
                status: "published",
                sourceEventId: EVENT_ID,
                updatedAt: NOW,
            },
            ["lessonId"],
        )
    })

    it("stores no source event as null", async () => {
        const em = mockEntityManager({ upsert: [LessonCatalogProjectionEntity, {}] })
        const projection = await build(em)

        await projection.recomputeCatalog({
            lessonId: "lesson-1",
            version: "v3",
            topic: "http",
            category: "backend",
            difficulty: "hard",
            titles: {},
            status: "superseded",
        })

        expect(em.upsert).toHaveBeenCalledWith(
            LessonCatalogProjectionEntity,
            expect.objectContaining({ status: "superseded", sourceEventId: null }),
            ["lessonId"],
        )
    })
})

describe("LessonCatalogProjection getLessonMeta", () => {
    it("is null for an unknown lesson", async () => {
        const projection = await build(mockEntityManager({ findOne: [LessonCatalogProjectionEntity, null] }))

        await expect(projection.getLessonMeta("missing")).resolves.toBeNull()
    })

    it("maps the row with an ISO update time", async () => {
        const em = mockEntityManager({ findOne: [LessonCatalogProjectionEntity, row("lesson-1", { en: "Caching" })] })
        const projection = await build(em)

        await expect(projection.getLessonMeta("lesson-1")).resolves.toEqual({
            lessonId: "lesson-1",
            version: "v2",
            topic: "http",
            category: "backend",
            difficulty: "medium",
            titles: { en: "Caching" },
            status: "published",
            updatedAt: NOW.toISOString(),
        })
        expect(em.findOne).toHaveBeenCalledWith(LessonCatalogProjectionEntity, { where: { lessonId: "lesson-1" } })
    })
})

describe("LessonCatalogProjection getLessons", () => {
    it("lists only published lessons, capped at 5000 rows", async () => {
        const em = mockEntityManager({ find: [LessonCatalogProjectionEntity, []] })
        const projection = await build(em)

        const lessons = await projection.getLessons({ locale: "en" })

        expect(lessons.size).toBe(0)
        expect(em.find).toHaveBeenCalledWith(LessonCatalogProjectionEntity, {
            where: { status: "published" },
            take: 5_000,
        })
    })

    it("keys lessons by id and picks the title in the locale, then vi, then en, then the id", async () => {
        const em = mockEntityManager({
            find: [
                LessonCatalogProjectionEntity,
                [
                    row("a", { en: "A en", vi: "A vi" }),
                    row("b", { vi: "B vi" }),
                    row("c", { en: "C en" }),
                    row("d", {}),
                ],
            ],
        })
        const projection = await build(em)

        const lessons = await projection.getLessons({ locale: "en" })

        expect(lessons.get("a")).toEqual({ id: "a", version: "v2", title: "A en", topicId: "http" })
        expect(lessons.get("b")?.title).toBe("B vi")
        expect(lessons.get("c")?.title).toBe("C en")
        expect(lessons.get("d")?.title).toBe("d")
    })

    it("answers the port alias lessons through getLessons", async () => {
        const em = mockEntityManager({ find: [LessonCatalogProjectionEntity, [row("a", { vi: "A vi", en: "A en" })]] })
        const projection = await build(em)

        const lessons = await projection.lessons({ locale: "vi" })

        expect(lessons.get("a")?.title).toBe("A vi")
    })
})

describe("LessonCatalogProjection getRubric", () => {
    const lesson = { id: "a", version: "v2", title: "A", topicId: "http" }

    it("is empty until the rubric projection is populated", async () => {
        const projection = await build(mockEntityManager())

        await expect(projection.getRubric({ lesson, locale: "en" })).resolves.toEqual({ criteria: [] })
    })

    it("answers the port alias rubricOf through getRubric", async () => {
        const projection = await build(mockEntityManager())

        await expect(projection.rubricOf({ lesson, locale: "vi" })).resolves.toEqual({ criteria: [] })
    })
})
