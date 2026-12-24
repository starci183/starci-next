import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { LessonCatalogOutcome, LessonCatalogStatus, OptionalLessonCatalogGrading } from "@modules/events/learning"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, advisoryXactLock } from "@modules/platform/database"
import { LessonCatalogPortBase } from "./lesson-catalog.adapter"
import { LessonCatalogProjectionEntity } from "./lesson-catalog.projection-entity"

const LESSON_CATALOG_MAX_ROWS = 5_000

/** Input for updating a lesson catalog entry in the local projection. */
export interface RecomputeLessonCatalogParams {
    /** Id of the lesson whose catalog row is updated. */
    readonly lessonId: string
    /** Revision string of the lesson content being written. */
    readonly version: string
    /** Topic slug the lesson is filed under. */
    readonly topic: string
    /** Category slug the lesson is grouped under. */
    readonly category: string
    /** Difficulty label of the lesson. */
    readonly difficulty: string
    /** Lesson titles keyed by locale code. */
    readonly titles: Readonly<Record<string, string>>
    /** Lifecycle state to store: published or superseded. */
    readonly status: LessonCatalogStatus
    /** What a grader needs of the lesson; absent or null from an event written before those facts travelled. */
    readonly grading?: OptionalLessonCatalogGrading
    /** When learning last changed the lesson, as an ISO-8601 string: an older fact never replaces a newer one. */
    readonly updatedAt: string
    /** Id of the event that caused this update, or null or absent when none. */
    readonly sourceEventId?: string | null
}

/** Read-only view returned by `LessonCatalogProjection.getLessonMeta`. */
export interface LessonMetaView {
    /** Id of the lesson the metadata describes. */
    readonly lessonId: string
    /** Revision string of the lesson content. */
    readonly version: string
    /** Topic slug the lesson is filed under. */
    readonly topic: string
    /** Category slug the lesson is grouped under. */
    readonly category: string
    /** Difficulty label of the lesson. */
    readonly difficulty: string
    /** Lesson titles keyed by locale code. */
    readonly titles: Readonly<Record<string, string>>
    /** Lifecycle state of the lesson, published or superseded. */
    readonly status: LessonCatalogStatus
    /** When the catalog row was last written, as an ISO-8601 string. */
    readonly updatedAt: string
}

/** Result of looking up lesson catalog metadata by id. */
export type LessonMetaLookupResult = LessonMetaView | null

/** Lookup for listing published lessons in one locale. */
export interface LessonCatalogLookup {
    /** Language the lesson titles are read in, Vietnamese or English. */
    readonly locale: "vi" | "en"
}

/** Minimal lesson reference returned from the local `career` catalog projection. */
export interface LessonCatalogRef {
    /** Id of the lesson, the key used by the lessons map. */
    readonly id: string
    /** Revision string of the lesson this reference points to. */
    readonly version: string
    /** Lesson title in the requested locale, falling back to Vietnamese, then English, then the id. */
    readonly title: string
    /** Id of the topic the lesson belongs to, taken from the stored topic slug. */
    readonly topicId: string
}

/** One rubric criterion of a lesson's AI-graded activity. */
export interface LessonRubricCriterion {
    /** Id of the criterion within its rubric. */
    readonly id: string
    /** What the learner's written answer is graded on. */
    readonly criterion: string
    /** What a correct answer must show to meet this criterion. */
    readonly expectedEvidence: string
    /** The wrong idea a learner may hold on this criterion, which the grader looks for. */
    readonly misconception: string
}

/** Lookup of one lesson with what it teaches. */
export interface LessonOutcomesLookup {
    /** Id of the lesson. */
    readonly id: string
    /** Language the texts are returned in, Vietnamese or English. */
    readonly locale: "vi" | "en"
}

/** One lesson with what it teaches, in one locale. */
export interface LessonOutcomesView {
    /** Id of the lesson. */
    readonly id: string
    /** Lesson title in the locale, falling back as the catalogue does. */
    readonly title: string
    /** Language the lesson is built in, or `agnostic`. */
    readonly implementation: string
    /** The learning outcomes. */
    readonly learningOutcomes: ReadonlyArray<LessonCatalogOutcome>
}

/** A lesson with what it teaches, or null when this database does not know it (yet). */
export type OptionalLessonOutcomesView = LessonOutcomesView | null

/** Request for the rubric of a projected lesson. */
export interface LessonRubricRequest {
    /** The projected lesson whose rubric is wanted. */
    readonly lesson: LessonCatalogRef
    /** Language the rubric text is returned in, Vietnamese or English. */
    readonly locale: "vi" | "en"
}

/** Rubric view returned for a projected lesson. */
export interface LessonRubricView {
    /** Rubric criteria in grading order; empty when the lesson has no AI-graded activity. */
    readonly criteria: ReadonlyArray<LessonRubricCriterion>
}

/** The rubric of a lesson, or null when this database does not know it (yet). */
export type OptionalLessonRubricView = LessonRubricView | null

/** The title in the locale, falling back to Vietnamese, then English, then the id. */
const titleOf = (row: LessonCatalogProjectionEntity, locale: "vi" | "en"): string =>
    row.titles[locale] ?? row.titles["vi"] ?? row.titles["en"] ?? row.lessonId

@Injectable()
/** Local read model for lesson catalog metadata in `career`: the sole writer of `career.lesson_catalog_projections`. */
export class LessonCatalogProjection extends LessonCatalogPortBase {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {
        super()
    }

    /**
     * Writes the lesson as the fact states it. Facts may arrive twice or out of order, so one older than the stored one changes
     * nothing, and one without grading facts never takes away those the same version already has.
     */
    async recomputeCatalog(params: RecomputeLessonCatalogParams): Promise<void> {
        const statedAt = new Date(params.updatedAt)
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `lesson-catalog:${params.lessonId}`)
            const held = await manager.findOne(LessonCatalogProjectionEntity, { where: { lessonId: params.lessonId } })
            if (held?.statedAt && held.statedAt.getTime() > statedAt.getTime()) return
            const known = held?.version === params.version ? held.grading : null
            await manager.upsert(
                LessonCatalogProjectionEntity,
                {
                    lessonId: params.lessonId,
                    version: params.version,
                    topic: params.topic,
                    category: params.category,
                    difficulty: params.difficulty,
                    titles: params.titles,
                    status: params.status,
                    grading: params.grading ?? known,
                    sourceEventId: params.sourceEventId ?? null,
                    statedAt,
                    updatedAt: this.clock.now(),
                },
                ["lessonId"],
            )
        })
    }

    /** Reads lesson catalog metadata from `career` without cross-database joins. */
    async getLessonMeta(lessonId: string): Promise<LessonMetaLookupResult> {
        const row = await this.entityManager.findOne(LessonCatalogProjectionEntity, {
            where: { lessonId },
        })
        if (row === null) return null
        return {
            lessonId: row.lessonId,
            version: row.version,
            topic: row.topic,
            category: row.category,
            difficulty: row.difficulty,
            titles: row.titles,
            status: row.status,
            updatedAt: row.updatedAt.toISOString(),
        }
    }

    /** Lists published lessons from the local `career` projection keyed by lesson id. */
    async getLessons(params: LessonCatalogLookup): Promise<ReadonlyMap<string, LessonCatalogRef>> {
        const rows = await this.entityManager.find(LessonCatalogProjectionEntity, {
            where: { status: "published" },
            take: LESSON_CATALOG_MAX_ROWS,
        })
        const entries = new Map<string, LessonCatalogRef>()
        for (const row of rows) {
            entries.set(row.lessonId, {
                id: row.lessonId,
                version: row.version,
                title: titleOf(row, params.locale),
                topicId: row.topic,
            })
        }
        return entries
    }

    /** The lesson with its outcomes in the locale; null, never a lesson that teaches nothing, while its grading facts have not arrived. */
    async getLessonOutcomes(lookup: LessonOutcomesLookup): Promise<OptionalLessonOutcomesView> {
        const row = await this.entityManager.findOne(LessonCatalogProjectionEntity, { where: { lessonId: lookup.id } })
        if (row === null || row.grading === null) return null
        return {
            id: row.lessonId,
            title: titleOf(row, lookup.locale),
            implementation: row.grading.implementation,
            learningOutcomes: row.grading.outcomes[lookup.locale],
        }
    }

    /** The rubric of the lesson in the locale; null, never an empty rubric, while the lesson's grading facts have not arrived. */
    async getRubric(request: LessonRubricRequest): Promise<OptionalLessonRubricView> {
        const row = await this.entityManager.findOne(LessonCatalogProjectionEntity, {
            where: { lessonId: request.lesson.id },
        })
        if (row === null || row.grading === null) return null
        return { criteria: row.grading.rubric[request.locale] }
    }
}
