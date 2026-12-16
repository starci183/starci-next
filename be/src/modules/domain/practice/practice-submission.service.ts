import { Injectable, Optional } from "@nestjs/common"
import { In, LessThan, MoreThanOrEqual, Not, type EntityManager } from "typeorm"
import { PracticeUpdatedEvent } from "@modules/events/learning"
import {
    InjectJudge0Gateway,
    Judge0Error,
    type Judge0CaseResult,
    type Judge0Gateway,
} from "@modules/integrations/judge0"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX, advisoryXactLock } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { InjectTimer, type Timer } from "@modules/platform/retry"
import { PracticeError, PracticeErrorCode } from "./errors/practice.error"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeSolutionRevealEntity } from "./persistence/entities/practice-solution-reveal.entity"
import { PracticeSubmissionEntity } from "./persistence/entities/practice-submission.entity"
import { patternTitleOf } from "./practice-catalog.policy"
import { PracticeJudgeLanesService } from "./practice-judge-lanes.service"
import { settingsOf } from "./practice-settings.policy"
import { languageNameOf } from "./practice-solution.policy"
import { InjectPracticeStreak, type PracticeStreakPort } from "./practice-streak.port"
import { compileOutputOf, isGraded, peakOf, summariesOf, verdictOf } from "./practice-verdict.policy"
import { toSubmissionView } from "./practice-view.mapper"
import { InjectPracticeOptions } from "./practice.decorators"
import { PracticeLogEvent } from "./practice.log-events"
import type { PracticeOptions } from "./practice.options"
import {
    PRACTICE_LANGUAGES,
    type PracticeLanguage,
    type PracticeSolveParams,
    type PracticeSubmissionKind,
    type PracticeSubmissionView,
    type PracticeTestSummary,
    type PracticeVerdict,
} from "./practice.contracts"

/** The window the per-learner submission limit counts in. */
const RATE_WINDOW_MS = 60_000

/** How long a submission may stay queued or running before it is given up as an internal error. */
const STALE_MS = 180_000

/** The failure code of a submission the judge could not finish for a reason the judge did not name. */
const JUDGING_FAILED = "PRACTICE_JUDGING_FAILED"

const UNGRADED_VERDICTS: ReadonlyArray<string> = ["queued", "running", "internal-error"]
const SUBMISSIONS_SCAN_MAX = 20000

const languageOf = (value: string): PracticeLanguage => {
    const found = PRACTICE_LANGUAGES.find((language) => language === value.toLowerCase())
    if (found === undefined) throw new PracticeError({ code: PracticeErrorCode.LanguageUnsupported })
    return found
}

/** What the judge answered for one submission, as it is stored. */
interface Outcome {
    readonly verdict: PracticeVerdict
    readonly tests: ReadonlyArray<PracticeTestSummary>
    readonly passed: number
    readonly total: number
    readonly compileOutput: string | null
    readonly failureCode: string | null
    readonly timeMs: number | null
    readonly memoryKb: number | null
}

/** What one judging job needs once the submission is stored. */
interface Job {
    readonly submissionId: string
    readonly learnerId: string
    readonly kind: PracticeSubmissionKind
    readonly language: PracticeLanguage
    readonly problem: PracticeProblemVersionEntity
}

/** Summary of a learner's completion within one pattern for event publishing. */
interface PatternProgressSnapshot {
    readonly problemCount: number
    readonly acceptedCount: number
    readonly viewedCount: number
    readonly language: string | null
}

@Injectable()
/**
 * Runs and submits solutions: it checks the language, the size and the rate limit, stores the submission queued, hands
 * it to the bounded queue in front of Judge0 and waits a short while for the verdict. A run judges the public example only and
 * counts for nothing; a submit judges the example and every hidden test, and a graded submit is announced to the streak.
 */
export class PracticeSubmissionService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectTimer() private readonly timer: Timer,
        @InjectLogger() private readonly logger: Logger,
        @InjectJudge0Gateway() private readonly judge: Judge0Gateway,
        @InjectPracticeStreak() private readonly streak: PracticeStreakPort,
        @InjectPracticeOptions() private readonly options: PracticeOptions,
        private readonly queue: PracticeJudgeLanesService,
        @Optional() @InjectEventBus() private readonly bus?: MessageBus,
    ) {}

    /** Runs the solution against the public example of the problem; nothing about the run counts as an attempt. */
    run(params: PracticeSolveParams): Promise<PracticeSubmissionView> {
        return this.solve("run", params)
    }

    /** Submits the solution against the example and every hidden test of the problem. */
    submit(params: PracticeSolveParams): Promise<PracticeSubmissionView> {
        return this.solve("submit", params)
    }

    /** Reads a submission of a learner as it stands; one that stayed in flight too long is given up first. */
    async read(learnerId: string, submissionId: string): Promise<PracticeSubmissionView> {
        const now = this.clock.now()
        await this.failStale(this.entityManager, learnerId, now)
        const row = await this.entityManager.findOne(PracticeSubmissionEntity, { where: { learnerId, submissionId } })
        if (row === null) throw new PracticeError({ code: PracticeErrorCode.SubmissionNotFound })
        return toSubmissionView({
            submission_id: row.submissionId,
            learner_id: row.learnerId,
            problem_id: row.problemId,
            problem_version: row.problemVersion,
            language: row.language,
            kind: row.kind,
            verdict: row.verdict,
            failure_code: row.failureCode,
            compile_output: row.compileOutput,
            tests: row.tests,
            passed_count: row.passedCount,
            total_count: row.totalCount,
            time_ms: row.timeMs,
            memory_kb: row.memoryKb,
            created_at: row.createdAt,
        })
    }

    private async solve(kind: PracticeSubmissionKind, params: PracticeSolveParams): Promise<PracticeSubmissionView> {
        const settings = settingsOf(this.options)
        const language = languageOf(params.language)
        if (params.source.trim() === "") throw new PracticeError({ code: PracticeErrorCode.SourceEmpty })
        if (Buffer.byteLength(params.source, "utf8") > settings.maxSourceBytes)
            throw new PracticeError({ code: PracticeErrorCode.SourceTooLarge })
        const problem = await this.entityManager.findOne(PracticeProblemVersionEntity, {
            where: { problemId: params.slug, status: "published" },
        })
        if (problem === null) throw new PracticeError({ code: PracticeErrorCode.ProblemNotFound })
        const stored = await this.store(kind, language, params, problem)
        const job = this.queue.run(() =>
            this.judging(
                { submissionId: stored.submissionId, learnerId: params.learnerId, kind, language, problem },
                params,
            ),
        )
        await this.waitFor(job, settings.waitMs)
        return this.read(params.learnerId, stored.submissionId)
    }

    /**
     * Stores the submission queued under the per-learner lock, so two requests of one learner cannot both pass the check: a
     * learner has at most one submission in flight and at most `submissionsPerMinute` per minute.
     */
    private store(
        kind: PracticeSubmissionKind,
        language: PracticeLanguage,
        params: PracticeSolveParams,
        problem: PracticeProblemVersionEntity,
    ): Promise<PracticeSubmissionEntity> {
        const settings = settingsOf(this.options)
        const now = this.clock.now()
        const total = problem.examples.length + (kind === "submit" ? problem.tests.length : 0)
        return this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, params.learnerId)
            await this.failStale(manager, params.learnerId, now)
            const windowStart = new Date(now.getTime() - RATE_WINDOW_MS)
            const staleStart = new Date(now.getTime() - STALE_MS)
            const cutoff = windowStart < staleStart ? windowStart : staleStart
            const recentRows = await manager.find(PracticeSubmissionEntity, {
                where: { learnerId: params.learnerId, createdAt: MoreThanOrEqual(cutoff) },
                select: { verdict: true, createdAt: true },
                take: LIST_ROWS_MAX,
            })
            const recent = recentRows.filter((row) => row.createdAt >= windowStart).length
            const inFlight = recentRows.filter(
                (row) => (row.verdict === "queued" || row.verdict === "running") && row.createdAt >= staleStart,
            ).length
            if (inFlight > 0 || recent >= settings.submissionsPerMinute)
                throw new PracticeError({ code: PracticeErrorCode.RateLimited })
            const saved = await manager.save(PracticeSubmissionEntity, {
                learnerId: params.learnerId,
                problemId: problem.problemId,
                problemVersion: problem.version,
                language,
                kind,
                source: params.source,
                verdict: "queued",
                failureCode: null,
                compileOutput: null,
                tests: [],
                passedCount: 0,
                totalCount: total,
                timeMs: null,
                memoryKb: null,
                createdAt: now,
                updatedAt: now,
                finishedAt: null,
            })
            return saved
        })
    }

    private async failStale(manager: EntityManager, learnerId: string, now: Date): Promise<void> {
        await manager.update(
            PracticeSubmissionEntity,
            {
                learnerId,
                verdict: In(["queued", "running"]),
                createdAt: LessThan(new Date(now.getTime() - STALE_MS)),
            },
            {
                verdict: "internal-error",
                failureCode: "PRACTICE_JUDGING_STALE",
                updatedAt: now,
                finishedAt: now,
            },
        )
    }

    /** Waits for the job or for the wait deadline, whichever comes first; the deadline is cancelled either way. */
    private async waitFor(job: Promise<void>, waitMs: number): Promise<void> {
        const cancels: Array<() => void> = []
        const expired = new Promise<void>((resolve) => cancels.push(this.timer.schedule(resolve, waitMs)))
        try {
            await Promise.race([job, expired])
        } finally {
            cancels.forEach((cancel) => cancel())
        }
    }

    /** Judges the stored submission and stores its verdict; never rejects, a failure becomes the internal-error verdict. */
    private async judging(job: Job, params: PracticeSolveParams): Promise<void> {
        const now = this.clock.now()
        const claimed = await this.entityManager.update(
            PracticeSubmissionEntity,
            { submissionId: job.submissionId, verdict: "queued" },
            { verdict: "running", updatedAt: now },
        )
        if ((claimed.affected ?? 0) === 0) return
        const examples = job.problem.examples
        const cases = job.kind === "run" ? examples : [...examples, ...job.problem.tests]
        try {
            const results = await this.judge.run({
                correlationId: job.submissionId,
                language: job.language,
                source: params.source,
                cases: cases.map((test) => ({ stdin: test.input, expectedOutput: test.output })),
                cpuTimeLimitMs: job.problem.timeLimitMs,
                memoryLimitKb: job.problem.memoryLimitKb,
            })
            await this.finish(job, results)
        } catch (cause) {
            const code = cause instanceof Judge0Error ? cause.code : JUDGING_FAILED
            this.logger.error(PracticeLogEvent.JudgingFailed, cause, { submissionId: job.submissionId, code })
            await this.complete(job, {
                verdict: "internal-error",
                tests: [],
                passed: 0,
                total: cases.length,
                compileOutput: null,
                failureCode: code,
                timeMs: null,
                memoryKb: null,
            })
        }
    }

    private async finish(job: Job, results: ReadonlyArray<Judge0CaseResult>): Promise<void> {
        const verdict = verdictOf(results)
        const tests = summariesOf(results, job.kind === "run" ? job.problem.examples : [])
        await this.complete(job, {
            verdict,
            tests,
            passed: tests.filter((test) => test.passed).length,
            total: results.length,
            compileOutput: compileOutputOf(results),
            failureCode: null,
            timeMs: peakOf(results.map((result) => result.timeMs)),
            memoryKb: peakOf(results.map((result) => result.memoryKb)),
        })
        if (job.kind === "submit" && isGraded(verdict)) await this.announce(job)
    }

    private async complete(job: Job, outcome: Outcome): Promise<void> {
        const now = this.clock.now()
        const shouldPublish = this.bus !== undefined && job.kind === "submit" && isGraded(outcome.verdict)
        if (!shouldPublish) {
            await this.writeOutcome(this.entityManager, job.submissionId, outcome, now)
            return
        }
        const bus = this.bus
        await this.entityManager.transaction(async (manager) => {
            await this.writeOutcome(manager, job.submissionId, outcome, now)
            const snapshot = await this.loadPatternSnapshot(manager, job.learnerId, job.problem.patternId)
            if (snapshot === null) return
            const event = PracticeUpdatedEvent.create(
                {
                    learnerId: job.learnerId,
                    solvedCount: snapshot.acceptedCount,
                    acceptedSubmissions: snapshot.acceptedCount,
                    patterns: {
                        [job.problem.patternId]: {
                            titleVi: patternTitleOf(job.problem.patternId, "vi"),
                            titleEn: patternTitleOf(job.problem.patternId, "en"),
                            problemCount: snapshot.problemCount,
                            acceptedCount: snapshot.acceptedCount,
                            viewedCount: snapshot.viewedCount,
                            language: snapshot.language,
                        },
                    },
                    lastSubmissionAt: now.toISOString(),
                    updatedAt: now.toISOString(),
                },
                `practice:${job.learnerId}:${job.problem.patternId}:${job.submissionId}`,
            )
            await bus.publish(event, manager, job.submissionId)
        })
    }

    private async writeOutcome(
        manager: EntityManager,
        submissionId: string,
        outcome: Outcome,
        now: Date,
    ): Promise<void> {
        await manager.update(
            PracticeSubmissionEntity,
            { submissionId, verdict: In(["queued", "running"]) },
            {
                verdict: outcome.verdict,
                tests: [...outcome.tests],
                passedCount: outcome.passed,
                totalCount: outcome.total,
                compileOutput: outcome.compileOutput,
                timeMs: outcome.timeMs,
                memoryKb: outcome.memoryKb,
                failureCode: outcome.failureCode,
                updatedAt: now,
                finishedAt: now,
            },
        )
    }

    private async loadPatternSnapshot(
        manager: EntityManager,
        learnerId: string,
        patternId: string,
    ): Promise<PatternProgressSnapshot | null> {
        const versions = await manager.find(PracticeProblemVersionEntity, {
            where: { status: "published", patternId },
            select: { problemId: true },
            take: LIST_ROWS_MAX,
        })
        if (versions.length === 0) return null
        const slugs = versions.map((v) => v.problemId)
        const [submissions, reveals] = await Promise.all([
            manager.find(PracticeSubmissionEntity, {
                where: {
                    learnerId,
                    problemId: In(slugs),
                    kind: "submit",
                    verdict: Not(In([...UNGRADED_VERDICTS])),
                },
                select: { problemId: true, verdict: true, language: true, createdAt: true },
                take: SUBMISSIONS_SCAN_MAX,
            }),
            manager.find(PracticeSolutionRevealEntity, {
                where: { learnerId, problemId: In(slugs) },
                select: { problemId: true, revealedAt: true },
                take: LIST_ROWS_MAX,
            }),
        ])
        const firstAccepted = new Map<string, Date>()
        const problemsByLang = new Map<string, Set<string>>()
        for (const sub of submissions) {
            if (sub.verdict !== "accepted") continue
            const prev = firstAccepted.get(sub.problemId)
            if (prev === undefined || sub.createdAt < prev) firstAccepted.set(sub.problemId, sub.createdAt)
            const set = problemsByLang.get(sub.language) ?? new Set<string>()
            set.add(sub.problemId)
            problemsByLang.set(sub.language, set)
        }
        const revealedBySlug = new Map(reveals.map((r) => [r.problemId, r.revealedAt]))
        let viewedCount = 0
        for (const slug of slugs) {
            const revealedAt = revealedBySlug.get(slug)
            if (revealedAt === undefined) continue
            const acceptedAt = firstAccepted.get(slug)
            if (acceptedAt === undefined || revealedAt <= acceptedAt) viewedCount += 1
        }
        const topLanguage = [...problemsByLang.entries()].sort(
            (a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]),
        )[0]?.[0]
        return {
            problemCount: versions.length,
            acceptedCount: firstAccepted.size,
            viewedCount,
            language: topLanguage === undefined ? null : languageNameOf(topLanguage),
        }
    }

    /** Announces the graded submit to the streak under the submission id; a refusal is logged and never undoes the grading. */
    private async announce(job: Job): Promise<void> {
        try {
            await this.streak.recordStreakAction({
                learnerId: job.learnerId,
                shard: "practice",
                action: "graded-attempt",
                actionId: job.submissionId,
                sourceRef: `practice/${job.problem.problemId}`,
                at: this.clock.now(),
            })
        } catch (cause) {
            this.logger.error(PracticeLogEvent.StreakFailed, cause, { submissionId: job.submissionId })
        }
    }
}
