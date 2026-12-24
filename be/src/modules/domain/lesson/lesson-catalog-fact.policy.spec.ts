import { Test } from "@nestjs/testing"
import { demoContentOf } from "@tests/fixtures/builders/lesson.builder"
import { LessonCatalogUpdatedEvent } from "@modules/events/learning"
import type { LessonContent, LessonLocale } from "./lesson.contracts"
import { lessonCatalogFactOf, type LessonCatalogSource } from "./lesson-catalog-fact.policy"

/** The token the testing module provides the function under. */
const SUBJECT_TOKEN: unique symbol = Symbol("lesson.catalog-fact")

const loadSubject = async (): Promise<typeof lessonCatalogFactOf> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: SUBJECT_TOKEN, useValue: lessonCatalogFactOf }],
    }).compile()
    return moduleRef.get<typeof lessonCatalogFactOf>(SUBJECT_TOKEN)
}

/** The demo lesson, its written activities graded by the AI teacher as given: a diagnostic one is never what a lesson requires. */
const contentOf = (isDiagnostic: boolean): LessonContent => {
    const content = demoContentOf()
    const graded = (locale: LessonLocale) => ({
        ...content.locales[locale],
        sections: content.locales[locale].sections.map((section) => ({
            ...section,
            activities: (section.activities ?? []).map((activity) =>
                activity.evaluationMethod === "ai-rubric" ? { ...activity, isDiagnostic } : activity,
            ),
        })),
    })
    return { ...content, locales: { vi: graded("vi"), en: graded("en") } }
}

const sourceOf = (overrides: Partial<LessonCatalogSource> = {}): LessonCatalogSource => ({
    lessonId: "demo-lesson",
    version: "v2",
    topic: "demo-topic",
    category: "backend",
    difficulty: "foundation",
    implementation: "typescript",
    content: contentOf(false),
    importedAt: new Date("2026-12-24T10:00:00.000Z"),
    ...overrides,
})

describe("lessonCatalogFactOf", () => {
    it("carries the rubric of the AI-graded activity and the outcomes in both locales, through the event's own parser", async () => {
        const { content } = sourceOf()

        const { grading } = LessonCatalogUpdatedEvent.parse((await loadSubject())(sourceOf()))

        expect(grading?.implementation).toBe("typescript")
        expect(grading?.outcomes.vi).toEqual(content.locales.vi.learningOutcomes)
        expect(grading?.outcomes.en).toEqual(content.locales.en.learningOutcomes)
        expect(grading?.rubric.vi.length).toBeGreaterThan(0)
        expect(grading?.rubric.en.map(({ id }) => id)).toEqual(grading?.rubric.vi.map(({ id }) => id))
        expect(Object.keys(grading?.rubric.vi[0] ?? {}).sort()).toEqual([
            "criterion",
            "expectedEvidence",
            "id",
            "misconception",
        ])
    })

    it("says with an empty list that a lesson requires no AI-graded activity", async () => {
        const subject = await loadSubject()

        expect(subject(sourceOf({ content: contentOf(true) })).grading?.rubric).toEqual({ vi: [], en: [] })
    })
})

describe("LessonCatalogUpdatedEvent grading", () => {
    it("reads an event written before the grading facts travelled as unknown", async () => {
        const { grading, ...before } = (await loadSubject())(sourceOf())

        expect(grading).toBeDefined()
        expect(LessonCatalogUpdatedEvent.parse(before).grading).toBeNull()
    })

    it("refuses grading facts that miss a locale", async () => {
        const fact = (await loadSubject())(sourceOf())
        const broken = { ...fact, grading: { ...fact.grading, rubric: { vi: [] } } }

        expect(() => LessonCatalogUpdatedEvent.parse(broken)).toThrow()
    })
})
