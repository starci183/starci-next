import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { LessonCatalogStatus } from "@modules/events/learning"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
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

/** Request for the rubric of a projected lesson. */
export interface LessonRubricRequest {
    /** The projected lesson whose rubric is wanted. */
    readonly lesson: LessonCatalogRef
    /** Language the rubric text is returned in, Vietnamese or English. */
    readonly locale: "vi" | "en"
}

/** Rubric view returned for a projected lesson. */
export interface LessonRubricView {
    /** Rubric criteria in grading order; empty until rubric projection is populated. */
    readonly criteria: ReadonlyArray<LessonRubricCriterion>
}

@Injectable()
/** Local read model for lesson catalog metadata in `career`: the sole writer of `career.lesson_catalog_projections`. */
export class LessonCatalogProjection extends LessonCatalogPortBase {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {
        super()
    }

    /** Upserts a lesson catalog metadata row in `career`. */
    async recomputeCatalog(params: RecomputeLessonCatalogParams): Promise<void> {
        await this.entityManager.upsert(
            LessonCatalogProjectionEntity,
            {
                lessonId: params.lessonId,
                version: params.version,
                topic: params.topic,
                category: params.category,
                difficulty: params.difficulty,
                titles: params.titles,
                status: params.status,
                sourceEventId: params.sourceEventId ?? null,
                updatedAt: this.clock.now(),
            },
            ["lessonId"],
        )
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
                title: row.titles[params.locale] ?? row.titles["vi"] ?? row.titles["en"] ?? row.lessonId,
                topicId: row.topic,
            })
        }
        return entries
    }

    /** Returns the projected rubric for a lesson (empty until rubric projection is populated). */
    getRubric(_request: LessonRubricRequest): Promise<LessonRubricView> {
        return Promise.resolve({ criteria: [] })
    }
}
