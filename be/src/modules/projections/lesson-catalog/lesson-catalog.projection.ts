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
    readonly lessonId: string
    readonly version: string
    readonly topic: string
    readonly category: string
    readonly difficulty: string
    readonly titles: Readonly<Record<string, string>>
    readonly status: LessonCatalogStatus
    readonly sourceEventId?: string | null
}

/** Read-only view returned by `LessonCatalogProjection.getLessonMeta`. */
export interface LessonMetaView {
    readonly lessonId: string
    readonly version: string
    readonly topic: string
    readonly category: string
    readonly difficulty: string
    readonly titles: Readonly<Record<string, string>>
    readonly status: LessonCatalogStatus
    readonly updatedAt: string
}

/** Result of looking up lesson catalog metadata by id. */
export type LessonMetaLookupResult = LessonMetaView | null

/** Lookup for listing published lessons in one locale. */
export interface LessonCatalogLookup {
    readonly locale: "vi" | "en"
}

/** Minimal lesson reference returned from the local `career` catalog projection. */
export interface LessonCatalogRef {
    readonly id: string
    readonly version: string
    readonly title: string
    readonly topicId: string
}

/** One rubric criterion of a lesson's AI-graded activity. */
export interface LessonRubricCriterion {
    readonly id: string
    readonly criterion: string
    readonly expectedEvidence: string
    readonly misconception: string
}

/** Request for the rubric of a projected lesson. */
export interface LessonRubricRequest {
    readonly lesson: LessonCatalogRef
    readonly locale: "vi" | "en"
}

/** Rubric view returned for a projected lesson. */
export interface LessonRubricView {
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
