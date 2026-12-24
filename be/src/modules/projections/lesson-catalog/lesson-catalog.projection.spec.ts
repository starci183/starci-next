import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mockEntityManager, type MockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import type { LessonCatalogGrading } from "@modules/events/learning"
import { LessonCatalogProjection, type RecomputeLessonCatalogParams } from "./lesson-catalog.projection"
import { LessonCatalogProjectionEntity } from "./lesson-catalog.projection-entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")
/** When learning last changed the lesson. */
const STATED_AT = "2026-11-08T09:00:00.000Z"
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

const GRADING: LessonCatalogGrading = {
    implementation: "typescript",
    outcomes: { vi: [{ id: "o1", text: "Guards vi" }], en: [{ id: "o1", text: "Guards" }] },
    rubric: {
        vi: [{ id: "c1", criterion: "Criterion vi", expectedEvidence: "evidence vi", misconception: "wrong idea vi" }],
        en: [{ id: "c1", criterion: "Criterion", expectedEvidence: "evidence", misconception: "wrong idea" }],
    },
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
        grading: GRADING,
        sourceEventId: null,
        statedAt: new Date(STATED_AT),
        updatedAt: NOW,
    })

const fact = (overrides: Partial<RecomputeLessonCatalogParams> = {}): RecomputeLessonCatalogParams => ({
    lessonId: "lesson-1",
    version: "v2",
    topic: "http",
    category: "backend",
    difficulty: "medium",
    titles: { en: "Caching" },
    status: "published",
    grading: GRADING,
    updatedAt: STATED_AT,
    sourceEventId: EVENT_ID,
    ...overrides,
})

/** A projection whose lesson is held as given; the lock's two function calls answer a hash. */
const writing = async (held: LessonCatalogProjectionEntity | null) => {
    const em = mockEntityManager({
        findOne: [LessonCatalogProjectionEntity, held],
        upsert: [LessonCatalogProjectionEntity, {}],
    })
    em.query.mockResolvedValue([{ hashtextextended: "1" }])
    fakeTransaction(em)
    return { em, projection: await build(em) }
}

describe("LessonCatalogProjection recomputeCatalog", () => {
    it("upserts the catalog row keyed by lesson, with the time of the fact and stamped with the clock", async () => {
        const { em, projection } = await writing(null)

        await projection.recomputeCatalog(fact())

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
                grading: GRADING,
                sourceEventId: EVENT_ID,
                statedAt: new Date(STATED_AT),
                updatedAt: NOW,
            },
            ["lessonId"],
        )
    })

    it("does not bring an older version back when its fact arrives late", async () => {
        const { em, projection } = await writing(row("lesson-1", { en: "Caching" }))

        await projection.recomputeCatalog(fact({ version: "v1", updatedAt: "2026-11-01T09:00:00.000Z" }))

        expect(em.upsert).not.toHaveBeenCalled()
    })

    it.each([
        ["keeps the grading facts of the same version", "v2", GRADING],
        ["does not lend another version the old grading facts", "v3", null],
    ])("when a fact brings none, %s", async (_name, version, grading) => {
        const { em, projection } = await writing(row("lesson-1", { en: "Caching" }))

        await projection.recomputeCatalog(fact({ version, grading: null, sourceEventId: null }))

        expect(em.upsert).toHaveBeenCalledWith(
            LessonCatalogProjectionEntity,
            expect.objectContaining({ version, grading, sourceEventId: null }),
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

describe("LessonCatalogProjection find", () => {
    it("answers the lesson with its outcomes and its language", async () => {
        const held = row("a", { vi: "A vi", en: "A en" })
        const projection = await build(mockEntityManager({ findOne: [LessonCatalogProjectionEntity, held] }))

        await expect(projection.find({ id: "a", locale: "en" })).resolves.toEqual({
            id: "a",
            title: "A en",
            implementation: "typescript",
            learningOutcomes: GRADING.outcomes.en,
        })
    })

    it("answers null, never a lesson that teaches nothing, while its grading facts have not arrived", async () => {
        const held = Object.assign(row("a", {}), { grading: null })
        const projection = await build(mockEntityManager({ findOne: [LessonCatalogProjectionEntity, held] }))

        await expect(projection.find({ id: "a", locale: "en" })).resolves.toBeNull()
    })
})

describe("LessonCatalogProjection getRubric", () => {
    const lesson = { id: "a", version: "v2", title: "A", topicId: "http" }

    it("answers the rubric of the lesson in the locale", async () => {
        const projection = await build(mockEntityManager({ findOne: [LessonCatalogProjectionEntity, row("a", {})] }))

        await expect(projection.getRubric({ lesson, locale: "en" })).resolves.toEqual({ criteria: GRADING.rubric.en })
    })

    it.each([
        ["the lesson is not known", null],
        ["its grading facts have not arrived", Object.assign(row("a", {}), { grading: null })],
    ])("answers null, never an empty rubric, when %s", async (_case, held) => {
        const projection = await build(mockEntityManager({ findOne: [LessonCatalogProjectionEntity, held] }))

        await expect(projection.getRubric({ lesson, locale: "en" })).resolves.toBeNull()
    })

    it("answers the port alias rubricOf through getRubric", async () => {
        const projection = await build(mockEntityManager({ findOne: [LessonCatalogProjectionEntity, row("a", {})] }))

        await expect(projection.rubricOf({ lesson, locale: "vi" })).resolves.toEqual({ criteria: GRADING.rubric.vi })
    })
})
