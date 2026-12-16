import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { LessonCatalogStatus } from "@modules/events/learning"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { LessonCatalogProjectionEntity } from "./lesson-catalog.projection-entity"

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

@Injectable()
/** Local read model for lesson catalog metadata in `career`: the sole writer of `career.lesson_catalog_projections`. */
export class LessonCatalogProjection {
    constructor(@InjectEntityManagerOf("career") private readonly entityManager: EntityManager) {}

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
                updatedAt: new Date(),
            },
            ["lessonId"],
        )
    }

    /** Reads lesson catalog metadata from `career` without cross-database joins. */
    async getLessonMeta(lessonId: string): Promise<LessonMetaView | null> {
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
}
