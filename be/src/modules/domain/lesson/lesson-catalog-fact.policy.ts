import type { LessonCatalogGrading, LessonCatalogUpdatedPayload } from "@modules/events/learning"
import type { LessonContent, LessonCriterion, LessonLocale } from "./lesson.contracts"

/** The method of an activity a written answer to which the AI teacher grades. */
const AI_RUBRIC = "ai-rubric"

/** The live version of a lesson as the catalogue fact is built from it: a draft being stored, or a stored version. */
export interface LessonCatalogSource {
    /** The lesson. */
    readonly lessonId: string
    /** The version. */
    readonly version: string
    /** The topic. */
    readonly topic: string
    /** The category. */
    readonly category: string
    /** The difficulty. */
    readonly difficulty: string
    /** The implementation language, or `agnostic`. */
    readonly implementation: string
    /** The parsed content. */
    readonly content: LessonContent
    /** When the version was imported. */
    readonly importedAt: Date
}

/** The rubric of the first activity the lesson requires (a section activity that is no diagnostic) and the AI teacher grades. */
const rubricOf = (content: LessonContent, locale: LessonLocale): ReadonlyArray<LessonCriterion> =>
    content.locales[locale].sections
        .flatMap((section) => section.activities ?? [])
        .filter((activity) => activity.isDiagnostic !== true && activity.evaluationMethod === AI_RUBRIC)
        .map((activity) => activity.rubric ?? [])
        .find((rubric) => rubric.length > 0) ?? []

/** What a grader outside learning needs of the lesson: its language, its outcomes and its rubric, in both locales. */
const gradingOf = ({ content, implementation }: LessonCatalogSource): LessonCatalogGrading => {
    const outcomesOf = (locale: LessonLocale) =>
        content.locales[locale].learningOutcomes.map(({ id, text }) => ({ id, text }))
    const criteriaOf = (locale: LessonLocale) =>
        rubricOf(content, locale).map(({ id, criterion, expectedEvidence, misconception }) => ({
            id,
            criterion,
            expectedEvidence,
            misconception,
        }))
    return {
        implementation,
        outcomes: { vi: outcomesOf("vi"), en: outcomesOf("en") },
        rubric: { vi: criteriaOf("vi"), en: criteriaOf("en") },
    }
}

/** The catalogue fact of a live lesson version, as `learning.lesson-catalog-updated` carries it to the other services. */
export const lessonCatalogFactOf = (source: LessonCatalogSource): LessonCatalogUpdatedPayload => ({
    lessonId: source.lessonId,
    version: source.version,
    topic: source.topic,
    category: source.category,
    difficulty: source.difficulty,
    titles: { vi: source.content.locales.vi.title, en: source.content.locales.en.title },
    status: "published",
    updatedAt: source.importedAt.toISOString(),
    grading: gradingOf(source),
})
