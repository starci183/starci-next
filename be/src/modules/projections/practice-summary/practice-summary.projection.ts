import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { PracticePatternSummary } from "@modules/events/learning"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { PracticeSummaryProjectionEntity } from "./practice-summary.projection-entity"

/** Input for updating a learner's practice summary projection. */
export interface RecomputePracticeSummaryParams {
    /** Id of the learner whose summary is written. */
    readonly learnerId: string
    /** Problems solved in the patterns named here. */
    readonly solvedCount: number
    /** Accepted submissions in the patterns named here. */
    readonly acceptedSubmissions: number
    /** The per-pattern summaries that changed, keyed by pattern id. */
    readonly patterns: Readonly<Record<string, PracticePatternSummary>>
    /** Time of the learner's last submission as an ISO-8601 string, or null when there is none. */
    readonly lastSubmissionAt: string | null
    /** Id of the event that caused this update, or null or absent when none. */
    readonly sourceEventId?: string | null
}

/** Read-only view returned by `PracticeSummaryProjection.getPracticeSummary`. */
export interface PracticeSummaryView {
    /** Id of the learner the summary belongs to. */
    readonly learnerId: string
    /** Number of problems the learner has solved so far. */
    readonly solvedCount: number
    /** Number of accepted submissions the learner has made across all patterns. */
    readonly acceptedSubmissions: number
    /** Per-pattern summaries keyed by pattern id. */
    readonly patterns: Readonly<Record<string, PracticePatternSummary>>
    /** When the learner last submitted, as an ISO-8601 string, or null when they never have. */
    readonly lastSubmissionAt: string | null
    /** When the summary was last written, as an ISO-8601 string. */
    readonly updatedAt: string
}

/** Result of looking up a learner's practice summary. */
export type PracticeSummaryLookupResult = PracticeSummaryView | null

/** Lookup for one practice pattern of one learner in one locale. */
export interface PracticeCompletionLookup {
    /** Id of the learner whose completion is read. */
    readonly learnerId: string
    /** Id of the practice pattern to read. */
    readonly patternId: string
    /** Language the pattern title is returned in, Vietnamese or English. */
    readonly locale: "vi" | "en"
}

/** Per-pattern completion evidence returned to the career experience engine. */
export interface PracticeCompletionEvidence {
    /** Id of the practice pattern the evidence describes. */
    readonly patternId: string
    /** Pattern title in the requested locale, or the pattern id when the learner has no record of it. */
    readonly title: string
    /** Number of problems in the pattern, zero when the learner has no record of it. */
    readonly problemCount: number
    /** Number of the learner's accepted submissions in this pattern. */
    readonly acceptedCount: number
    /** Number of problems in this pattern the learner has viewed. */
    readonly viewedCount: number
    /** Language of the pattern's problems, or null when none is recorded. */
    readonly language: string | null
}

/** The later of the stored submission time and the one an event carries; null when neither is known. */
const laterOf = (held: Date | null, announced: string | null): Date | null => {
    if (announced === null) return held
    const at = new Date(announced)
    return held !== null && held > at ? held : at
}

@Injectable()
/** Local read model for learner practice summaries in `career`: the sole writer of `career.practice_summary_projections`. */
export class PracticeSummaryProjection {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /**
     * Writes what an event says into the learner's row. An event names only the pattern just solved, so the patterns it does not
     * name stay as they are and count in the totals; replaying the same event writes the same row. The row is locked while it is
     * merged, so two events of one learner never lose each other's pattern.
     */
    async recomputeSummary(params: RecomputePracticeSummaryParams): Promise<void> {
        await this.entityManager.transaction(async (manager) => {
            const held = await manager.findOne(PracticeSummaryProjectionEntity, {
                where: { learnerId: params.learnerId },
                lock: { mode: "pessimistic_write" },
            })
            const others = Object.entries(held?.patterns ?? {}).filter(([id]) => !Object.hasOwn(params.patterns, id))
            const accepted = others.reduce((total, [, pattern]) => total + pattern.acceptedCount, 0)
            await manager.upsert(
                PracticeSummaryProjectionEntity,
                {
                    learnerId: params.learnerId,
                    solvedCount: accepted + params.solvedCount,
                    acceptedSubmissions: accepted + params.acceptedSubmissions,
                    patterns: { ...Object.fromEntries(others), ...params.patterns },
                    lastSubmissionAt: laterOf(held?.lastSubmissionAt ?? null, params.lastSubmissionAt),
                    sourceEventId: params.sourceEventId ?? null,
                    updatedAt: this.clock.now(),
                },
                ["learnerId"],
            )
        })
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
