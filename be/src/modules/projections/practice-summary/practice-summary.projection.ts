import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { PracticePatternSummary } from "@modules/events/learning"
import { InjectClock, type Clock } from "@modules/platform/clock"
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

/** Result of looking up a learner's practice summary. */
export type PracticeSummaryLookupResult = PracticeSummaryView | null

/** Lookup for one practice pattern of one learner in one locale. */
export interface PracticeCompletionLookup {
    readonly learnerId: string
    readonly patternId: string
    readonly locale: "vi" | "en"
}

/** Per-pattern completion evidence returned to the career experience engine. */
export interface PracticeCompletionEvidence {
    readonly patternId: string
    readonly title: string
    readonly problemCount: number
    readonly acceptedCount: number
    readonly viewedCount: number
    readonly language: string | null
}

@Injectable()
/** Local read model for learner practice summaries in `career`: the sole writer of `career.practice_summary_projections`. */
export class PracticeSummaryProjection {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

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
                updatedAt: this.clock.now(),
            },
            ["learnerId"],
        )
    }

    /** Reads a learner's practice summary from `career` without cross-database joins. */
    async getPracticeSummary(learnerId: string): Promise<PracticeSummaryLookupResult> {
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

    /** Returns a learner's completion evidence for one practice pattern from the local `career` projection. */
    async getCompletion(lookup: PracticeCompletionLookup): Promise<PracticeCompletionEvidence> {
        const summary = await this.getPracticeSummary(lookup.learnerId)
        const pattern = summary?.patterns[lookup.patternId]
        if (pattern === undefined) {
            return {
                patternId: lookup.patternId,
                title: lookup.patternId,
                problemCount: 0,
                acceptedCount: 0,
                viewedCount: 0,
                language: null,
            }
        }
        return {
            patternId: lookup.patternId,
            title: lookup.locale === "en" ? pattern.titleEn : pattern.titleVi,
            problemCount: pattern.problemCount,
            acceptedCount: pattern.acceptedCount,
            viewedCount: pattern.viewedCount,
            language: pattern.language,
        }
    }
}
