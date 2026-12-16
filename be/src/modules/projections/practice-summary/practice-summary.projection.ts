import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { PracticePatternSummary } from "@modules/events/learning"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { PracticeSummaryProjectionEntity } from "./practice-summary.projection-entity"

/** Input for updating a learner's practice summary projection. */
export interface RecomputePracticeSummaryParams {
    readonly learnerId: string
    readonly solvedCount: number
    readonly acceptedSubmissions: number
    readonly patterns: Readonly<Record<string, PracticePatternSummary>>
    readonly lastSubmissionAt: string | null
    readonly sourceEventId?: string | null
}

/** Read-only view returned by `PracticeSummaryProjection.getPracticeSummary`. */
export interface PracticeSummaryView {
    readonly learnerId: string
    readonly solvedCount: number
    readonly acceptedSubmissions: number
    readonly patterns: Readonly<Record<string, PracticePatternSummary>>
    readonly lastSubmissionAt: string | null
    readonly updatedAt: string
}

@Injectable()
/** Local read model for learner practice summaries in `career`: the sole writer of `career.practice_summary_projections`. */
export class PracticeSummaryProjection {
    constructor(@InjectEntityManagerOf("career") private readonly entityManager: EntityManager) {}

    /** Upserts a learner's practice summary row in `career`. */
    async recomputeSummary(params: RecomputePracticeSummaryParams): Promise<void> {
        await this.entityManager.upsert(
            PracticeSummaryProjectionEntity,
            {
                learnerId: params.learnerId,
                solvedCount: params.solvedCount,
                acceptedSubmissions: params.acceptedSubmissions,
                patterns: params.patterns,
                lastSubmissionAt: params.lastSubmissionAt === null ? null : new Date(params.lastSubmissionAt),
                sourceEventId: params.sourceEventId ?? null,
                updatedAt: new Date(),
            },
            ["learnerId"],
        )
    }

    /** Reads a learner's practice summary from `career` without cross-database joins. */
    async getPracticeSummary(learnerId: string): Promise<PracticeSummaryView | null> {
        const row = await this.entityManager.findOne(PracticeSummaryProjectionEntity, {
            where: { learnerId },
        })
        if (row === null) return null
        return {
            learnerId: row.learnerId,
            solvedCount: row.solvedCount,
            acceptedSubmissions: row.acceptedSubmissions,
            patterns: row.patterns,
            lastSubmissionAt: row.lastSubmissionAt === null ? null : row.lastSubmissionAt.toISOString(),
            updatedAt: row.updatedAt.toISOString(),
        }
    }
}
