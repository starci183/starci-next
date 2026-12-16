import { Injectable } from "@nestjs/common"
import { In, Not, type EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { PracticeError, PracticeErrorCode } from "./errors/practice.error"
import { PracticeHintRevealEntity } from "./persistence/entities/practice-hint-reveal.entity"
import { PracticePatternIntroEntity } from "./persistence/entities/practice-pattern-intro.entity"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeSolutionRevealEntity } from "./persistence/entities/practice-solution-reveal.entity"
import { PracticeSubmissionEntity } from "./persistence/entities/practice-submission.entity"
import { PRACTICE_PATTERNS, PRACTICE_PATTERN_IDS, patternTitleOf } from "./practice-catalog.policy"
import { languageNameOf } from "./practice-solution.policy"
import { failedTestIndexOf } from "./practice-verdict.policy"
import { toProblemItemView, toProblemView, toVerdict } from "./practice-view.mapper"
import type {
    PracticeNextParams,
    PracticeNextView,
    PracticePatternCompletionView,
    PracticePatternParams,
    PracticePatternView,
    PracticeProblemItemView,
    PracticeProblemView,
    PracticeReadParams,
    PracticeReadinessView,
} from "./practice.contracts"
import type {
    PracticeViewerPatternParams,
    PracticeViewerProblemParams,
    PracticeViewerReadParams,
} from "./practice-viewer.contracts"
import type { StatusRow } from "./persistence/practice.rows"

/** The learner id a guest read stands under: the nil uuid belongs to no learner, so every standing of a guest comes back empty. */
export const GUEST_LEARNER_ID = "00000000-0000-0000-0000-000000000000"

const UNGRADED_VERDICTS: ReadonlyArray<string> = ["queued", "running", "internal-error"]
const SUBMISSIONS_SCAN_MAX = 20000
const HINT_STEPS_MAX = 3

/** Aggregated submission standing for one problem. */
interface ProblemStanding {
    readonly accepted: boolean
    readonly tried: number
    readonly firstAcceptedAt: Date | null
    readonly lastSubmission: PracticeSubmissionEntity | null
}

/** Counts of published and accepted problems in one pattern. */
interface PatternCounts {
    readonly problemCount: number
    readonly acceptedCount: number
}

/** Mutable counts accumulator for one pattern. */
interface MutablePatternCounts {
    problemCount: number
    acceptedCount: number
}

/** Candidate problem to resume from an unaccepted graded submit. */
interface ResumeCandidate {
    readonly version: PracticeProblemVersionEntity
    readonly standing: ProblemStanding
}

const buildStandings = (submissions: ReadonlyArray<PracticeSubmissionEntity>): Map<string, ProblemStanding> => {
    const grouped = new Map<string, Array<PracticeSubmissionEntity>>()
    for (const sub of submissions) {
        const list = grouped.get(sub.problemId) ?? []
        list.push(sub)
        grouped.set(sub.problemId, list)
    }
    const standings = new Map<string, ProblemStanding>()
    for (const [problemId, list] of grouped) {
        const first = list[0]
        if (first === undefined) continue
        const accepted = list.filter((item) => item.verdict === "accepted")
        const firstAcc = accepted[0]
        const firstAcceptedAt =
            firstAcc === undefined
                ? null
                : accepted.reduce(
                      (earliest, item) => (item.createdAt < earliest.createdAt ? item : earliest),
                      firstAcc,
                  ).createdAt
        const lastSubmission = list.reduce(
            (latest, item) => (item.createdAt > latest.createdAt ? item : latest),
            first,
        )
        standings.set(problemId, {
            accepted: accepted.length > 0,
            tried: list.length,
            firstAcceptedAt,
            lastSubmission,
        })
    }
    return standings
}

const toStatusRow = (standing: ProblemStanding | undefined, revealedAt: Date | undefined): StatusRow => {
    let status = "unsolved"
    if (standing?.accepted === true) status = "accepted"
    else if ((standing?.tried ?? 0) > 0) status = "attempted"
    const solutionRevealed = revealedAt !== undefined
    const solutionViewed =
        revealedAt !== undefined &&
        (standing?.firstAcceptedAt === null ||
            standing?.firstAcceptedAt === undefined ||
            revealedAt <= standing.firstAcceptedAt)
    return { status, solution_revealed: solutionRevealed, solution_viewed: solutionViewed }
}

const patternRankOf = (patternId: string): number => {
    const idx = PRACTICE_PATTERN_IDS.indexOf(patternId)
    return idx === -1 ? PRACTICE_PATTERN_IDS.length : idx
}

@Injectable()
/**
 * The learner reads of the practice capability: the patterns with the numbers of the viewer, the problems of a pattern, one
 * problem to open, the problem to do next and the readiness per pattern. Every problem is open to every learner and, to read, to a guest;
 * nothing a read returns holds a hidden test or a solution.
 */
export class PracticeReadService {
    constructor(@InjectEntityManagerOf("core") private readonly entityManager: EntityManager) {}

    /** The patterns that have problems, in catalog order, with the counts of the viewer and the introduction of each. */
    async patterns(params: PracticeViewerReadParams): Promise<ReadonlyArray<PracticePatternView>> {
        const learnerId = params.learnerId ?? GUEST_LEARNER_ID
        const { locale } = params
        const [counts, intros] = await Promise.all([this.counts(learnerId), this.intros(locale)])
        return PRACTICE_PATTERNS.flatMap((pattern) => {
            const row = counts.get(pattern.id)
            if (row === undefined) return []
            return [
                {
                    patternId: pattern.id,
                    title: pattern.titles[locale],
                    problemCount: row.problemCount,
                    acceptedCount: row.acceptedCount,
                    intro: intros.get(pattern.id) ?? "",
                },
            ]
        })
    }

    /** The problems of a pattern in order, with the standing of the viewer. */
    async problems(params: PracticeViewerPatternParams): Promise<ReadonlyArray<PracticeProblemItemView>> {
        const learnerId = params.learnerId ?? GUEST_LEARNER_ID
        const { patternId, locale } = params
        if (!PRACTICE_PATTERNS.some((pattern) => pattern.id === patternId))
            throw new PracticeError({ code: PracticeErrorCode.PatternNotFound })
        const versions = await this.entityManager.find(PracticeProblemVersionEntity, {
            where: { status: "published", patternId },
            order: { orderIndex: "ASC", problemId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        if (versions.length === 0) throw new PracticeError({ code: PracticeErrorCode.PatternNotFound })
        const slugs = versions.map((v) => v.problemId)
        const [submissions, reveals] = await Promise.all([
            this.loadGradedSubmits(learnerId, slugs),
            this.loadReveals(learnerId, slugs),
        ])
        const standings = buildStandings(submissions)
        return versions.map((v) => {
            const st = toStatusRow(standings.get(v.problemId), reveals.get(v.problemId))
            return toProblemItemView({
                problem_id: v.problemId,
                title: v.titles[locale] ?? "",
                difficulty: v.difficulty,
                tags: v.tags,
                order_index: v.orderIndex,
                status: st.status,
                solution_revealed: st.solution_revealed,
                solution_viewed: st.solution_viewed,
            })
        })
    }

    /** One problem to open: statement, examples, starter codes and the hint steps the viewer opened. */
    async problem(params: PracticeViewerProblemParams): Promise<PracticeProblemView> {
        const learnerId = params.learnerId ?? GUEST_LEARNER_ID
        const { slug, locale } = params
        const row = await this.entityManager.findOne(PracticeProblemVersionEntity, {
            where: { problemId: slug, status: "published" },
        })
        if (row === null) throw new PracticeError({ code: PracticeErrorCode.ProblemNotFound })
        const [siblings, submissions, reveals, steps] = await Promise.all([
            this.entityManager.find(PracticeProblemVersionEntity, {
                where: { status: "published", patternId: row.patternId },
                order: { orderIndex: "ASC", problemId: "ASC" },
                select: { problemId: true, orderIndex: true },
                take: LIST_ROWS_MAX,
            }),
            this.loadGradedSubmits(learnerId, [slug]),
            this.loadReveals(learnerId, [slug]),
            this.entityManager.find(PracticeHintRevealEntity, {
                where: { learnerId, problemId: slug },
                order: { step: "ASC" },
                take: HINT_STEPS_MAX,
            }),
        ])
        const nextSibling = siblings.find(
            (candidate) =>
                candidate.orderIndex > row.orderIndex ||
                (candidate.orderIndex === row.orderIndex && candidate.problemId > row.problemId),
        )
        const standing = toStatusRow(buildStandings(submissions).get(slug), reveals.get(slug))
        return toProblemView(
            {
                problem_id: row.problemId,
                version: row.version,
                pattern_id: row.patternId,
                order_index: row.orderIndex,
                difficulty: row.difficulty,
                tags: row.tags,
                time_limit_ms: row.timeLimitMs,
                memory_limit_kb: row.memoryLimitKb,
                content: row.content,
                starter_codes: row.starterCodes,
                examples: row.examples,
                next_slug: nextSibling?.problemId ?? null,
            },
            locale,
            standing,
            steps.map((step) => step.step),
        )
    }

    /**
     * Where to go next: the first problem the learner has not got accepted (patterns in catalog order, problems in their order)
     * and the problem the learner most recently submitted without reaching Accepted; both restricted to one pattern when asked.
     */
    async next(params: PracticeNextParams): Promise<PracticeNextView> {
        const { learnerId, patternId, locale } = params
        if (patternId !== null && !PRACTICE_PATTERNS.some((pattern) => pattern.id === patternId))
            throw new PracticeError({ code: PracticeErrorCode.PatternNotFound })
        const [versions, submissions] = await Promise.all([
            this.entityManager.find(PracticeProblemVersionEntity, {
                where: patternId === null ? { status: "published" } : { status: "published", patternId },
                order: { orderIndex: "ASC", problemId: "ASC" },
                take: LIST_ROWS_MAX,
            }),
            this.loadGradedSubmits(learnerId),
        ])
        const standings = buildStandings(submissions)
        const sorted = [...versions].sort(
            (a, b) =>
                patternRankOf(a.patternId) - patternRankOf(b.patternId) ||
                a.orderIndex - b.orderIndex ||
                a.problemId.localeCompare(b.problemId),
        )
        const nextProblem = sorted.find((v) => standings.get(v.problemId)?.accepted !== true)
        const samePattern =
            nextProblem === undefined ? [] : sorted.filter((v) => v.patternId === nextProblem.patternId)
        const versionsById = new Map(versions.map((v) => [v.problemId, v]))
        let resumeEntry: ResumeCandidate | null = null
        for (const [slug, standing] of standings) {
            if (standing.accepted || standing.lastSubmission === null) continue
            const version = versionsById.get(slug)
            if (version === undefined) continue
            if (
                resumeEntry === null ||
                standing.lastSubmission.createdAt > (resumeEntry.standing.lastSubmission?.createdAt ?? new Date(0))
            ) {
                resumeEntry = { version, standing }
            }
        }
        return {
            next:
                nextProblem === undefined
                    ? null
                    : {
                          slug: nextProblem.problemId,
                          title: nextProblem.titles[locale] ?? "",
                          patternId: nextProblem.patternId,
                          patternTitle: patternTitleOf(nextProblem.patternId, locale),
                          position: samePattern.findIndex((v) => v.problemId === nextProblem.problemId) + 1,
                          patternProblemCount: samePattern.length,
                      },
            resume:
                resumeEntry?.standing.lastSubmission === null || resumeEntry === null
                    ? null
                    : {
                          slug: resumeEntry.version.problemId,
                          title: resumeEntry.version.titles[locale] ?? "",
                          patternId: resumeEntry.version.patternId,
                          patternTitle: patternTitleOf(resumeEntry.version.patternId, locale),
                          attempts: resumeEntry.standing.tried,
                          lastVerdict: toVerdict(resumeEntry.standing.lastSubmission.verdict),
                          failedTestIndex: failedTestIndexOf(resumeEntry.standing.lastSubmission.tests),
                      },
        }
    }

    /** How many problems of each pattern the learner got accepted: the practice side of hiring readiness. */
    async readiness(params: PracticeReadParams): Promise<ReadonlyArray<PracticeReadinessView>> {
        const { learnerId, locale } = params
        const counts = await this.counts(learnerId)
        return PRACTICE_PATTERNS.flatMap((pattern) => {
            const row = counts.get(pattern.id)
            return row === undefined
                ? []
                : [
                      {
                          patternId: pattern.id,
                          title: patternTitleOf(pattern.id, locale),
                          problemCount: row.problemCount,
                          acceptedCount: row.acceptedCount,
                      },
                  ]
        })
    }

    /**
     * What a learner has done in one pattern for the experience it may grant: the problems it has, the ones accepted and the
     * ones whose solution was revealed before the first Accepted. An unknown pattern, or one with no live problem, is not found.
     */
    async completion(params: PracticePatternParams): Promise<PracticePatternCompletionView> {
        const { learnerId, patternId, locale } = params
        const versions = await this.entityManager.find(PracticeProblemVersionEntity, {
            where: { status: "published", patternId },
            select: { problemId: true },
            take: LIST_ROWS_MAX,
        })
        if (versions.length === 0) throw new PracticeError({ code: PracticeErrorCode.PatternNotFound })
        const slugs = versions.map((v) => v.problemId)
        const [submissions, reveals] = await Promise.all([
            this.loadGradedSubmits(learnerId, slugs),
            this.loadReveals(learnerId, slugs),
        ])
        const standings = buildStandings(submissions)
        let acceptedCount = 0
        let viewedCount = 0
        for (const slug of slugs) {
            const st = toStatusRow(standings.get(slug), reveals.get(slug))
            if (st.status === "accepted") acceptedCount += 1
            if (st.solution_viewed) viewedCount += 1
        }
        const problemsByLang = new Map<string, Set<string>>()
        for (const sub of submissions) {
            if (sub.verdict !== "accepted") continue
            const set = problemsByLang.get(sub.language) ?? new Set<string>()
            set.add(sub.problemId)
            problemsByLang.set(sub.language, set)
        }
        const topLanguage = [...problemsByLang.entries()].sort(
            (a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]),
        )[0]?.[0]
        return {
            patternId,
            title: patternTitleOf(patternId, locale),
            problemCount: versions.length,
            acceptedCount,
            viewedCount,
            language: topLanguage === undefined ? null : languageNameOf(topLanguage),
        }
    }

    private async counts(learnerId: string): Promise<Map<string, PatternCounts>> {
        const [versions, submissions] = await Promise.all([
            this.entityManager.find(PracticeProblemVersionEntity, {
                where: { status: "published" },
                select: { problemId: true, patternId: true },
                take: LIST_ROWS_MAX,
            }),
            this.loadGradedSubmits(learnerId),
        ])
        const acceptedSlugs = new Set(submissions.filter((s) => s.verdict === "accepted").map((s) => s.problemId))
        const result = new Map<string, MutablePatternCounts>()
        for (const version of versions) {
            const entry = result.get(version.patternId) ?? { problemCount: 0, acceptedCount: 0 }
            entry.problemCount += 1
            if (acceptedSlugs.has(version.problemId)) entry.acceptedCount += 1
            result.set(version.patternId, entry)
        }
        return result
    }

    private async intros(locale: string): Promise<Map<string, string>> {
        const rows = await this.entityManager.find(PracticePatternIntroEntity, {
            where: { locale },
            take: LIST_ROWS_MAX,
        })
        return new Map(rows.map((row) => [row.patternId, row.intro]))
    }

    private loadGradedSubmits(
        learnerId: string,
        slugs?: ReadonlyArray<string>,
    ): Promise<Array<PracticeSubmissionEntity>> {
        return this.entityManager.find(PracticeSubmissionEntity, {
            where: {
                learnerId,
                kind: "submit",
                verdict: Not(In([...UNGRADED_VERDICTS])),
                ...(slugs === undefined ? {} : { problemId: In([...slugs]) }),
            },
            order: { createdAt: "DESC" },
            take: SUBMISSIONS_SCAN_MAX,
        })
    }

    private async loadReveals(learnerId: string, slugs: ReadonlyArray<string>): Promise<Map<string, Date>> {
        const rows = await this.entityManager.find(PracticeSolutionRevealEntity, {
            where: { learnerId, problemId: In([...slugs]) },
            take: LIST_ROWS_MAX,
        })
        return new Map(rows.map((row) => [row.problemId, row.revealedAt]))
    }
}
