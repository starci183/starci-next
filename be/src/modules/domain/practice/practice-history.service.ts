import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { PracticeError, PracticeErrorCode } from "./errors/practice.error"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeSubmissionEntity } from "./persistence/entities/practice-submission.entity"
import { PRACTICE_PATTERNS } from "./practice-catalog.policy"
import { decodedSubmissionsCursor, encodedSubmissionsCursor, submissionsPageLimit } from "./practice-page.policy"
import { settingsOf } from "./practice-settings.policy"
import { toSubmissionItemView } from "./practice-view.mapper"
import { InjectPracticeOptions } from "./practice.decorators"
import type { PracticeSubmissionsPageView, PracticeSubmissionsParams } from "./practice.contracts"
import type { PracticeOptions } from "./practice.options"

const UNGRADED_VERDICTS: ReadonlyArray<string> = ["queued", "running", "internal-error"]

@Injectable()
/** The graded submits a learner sent in one pattern, newest first, read by an opaque keyset cursor; only the rows of the learner named are read. */
export class PracticeHistoryService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectPracticeOptions() private readonly options: PracticeOptions,
    ) {}

    /**
     * One page of the graded submits of a learner in a pattern (runs and submits still judging are left out), newest first.
     * The cursor is the one the page before answered; a foreign one is PRACTICE_CURSOR_INVALID and an unknown pattern is
     * PRACTICE_PATTERN_NOT_FOUND. The limit defaults to the `submissionsPage` setting and is at most 50.
     */
    async submissions(params: PracticeSubmissionsParams): Promise<PracticeSubmissionsPageView> {
        const { learnerId, patternId, locale } = params
        if (!PRACTICE_PATTERNS.some((pattern) => pattern.id === patternId))
            throw new PracticeError({ code: PracticeErrorCode.PatternNotFound })
        const cursor = params.cursor === null ? null : decodedSubmissionsCursor(params.cursor)
        const limit = submissionsPageLimit(params.limit, settingsOf(this.options).submissionsPage)
        const problems = await this.entityManager.find(PracticeProblemVersionEntity, {
            where: { patternId, status: "published" },
            take: LIST_ROWS_MAX,
        })
        if (problems.length === 0) return { items: [], next: null }
        const titles = new Map(problems.map((problem) => [problem.problemId, problem.titles[locale] ?? ""]))
        const qb = this.entityManager
            .createQueryBuilder(PracticeSubmissionEntity, "s")
            .where(
                "s.learner_id = :learnerId AND s.kind = :kind AND s.verdict NOT IN (:...excluded) AND s.problem_id IN (:...slugs)",
                { learnerId, kind: "submit", excluded: [...UNGRADED_VERDICTS], slugs: [...titles.keys()] },
            )
            .orderBy("s.created_at", "DESC")
            .addOrderBy("s.submission_id", "DESC")
            .take(limit + 1)
        if (cursor !== null) {
            qb.andWhere("(s.created_at < :submittedAt OR (s.created_at = :submittedAt AND s.submission_id < :id))", {
                submittedAt: cursor.submittedAt,
                id: cursor.id,
            })
        }
        const rows = await qb.getMany()
        const kept = rows.slice(0, limit)
        const last = kept.at(-1)
        return {
            items: kept.map((row) =>
                toSubmissionItemView({
                    submission_id: row.submissionId,
                    problem_id: row.problemId,
                    title: titles.get(row.problemId) ?? "",
                    language: row.language,
                    verdict: row.verdict,
                    passed_count: row.passedCount,
                    total_count: row.totalCount,
                    time_ms: row.timeMs,
                    memory_kb: row.memoryKb,
                    created_at: row.createdAt,
                }),
            ),
            next:
                last !== undefined && rows.length > limit
                    ? encodedSubmissionsCursor({ submittedAt: last.createdAt.toISOString(), id: last.submissionId })
                    : null,
        }
    }
}
