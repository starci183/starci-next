import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { catalogItemOf, progressOf } from "@tests/fixtures/builders/lesson-read.builder"
import { AttemptOpenerService, AttemptReadService } from "@modules/domain/attempt"
import { LessonReadService } from "@modules/domain/lesson"
import { PracticeReadService } from "@modules/domain/practice"
import { ReviewQueueService } from "@modules/domain/review"
import { STREAK_SHARD_IDS, StreakService, type StreakSummary } from "@modules/domain/streak"
import {
    CAREER_READS_GATEWAY,
    type CareerProjectView,
    type CareerReadsGateway,
} from "@modules/integrations/career-reads"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { PROGRESS_ENTITLEMENTS, type ProgressEntitlementsPort } from "./progress-entitlements.port"
import { PROGRESS_HARNESS, type ProgressHarnessPort } from "./progress-harness.port"
import { ProgressLogEvent } from "./progress.log-events"
import type { HarnessSource } from "./progress.contracts"
import { ProgressService } from "./progress.service"

const LEARNER = "20000000-0000-4000-8000-000000000009"
const TOKEN = "learner-access-token"

const STREAK: StreakSummary = {
    today: "2026-11-17",
    current: 5,
    longest: 8,
    todayCounted: true,
    todayShards: [],
    days: [],
    week: { activeDays: 2, goal: 4 },
    freezes: { held: 1 },
    shardCounters: STREAK_SHARD_IDS.map((shard) => ({ shard, current: 0, longest: 0, activeDaysLast30: 0 })),
    badges: [],
    reminder: null,
}

const HARNESS: HarnessSource = {
    builds: [{ id: "agent-cli", title: "Agent", stages: [{ id: "s1", title: "Loop", state: "proved" }] }],
    doctor: [{ tool: "claude", passed: 3, total: 4, failed: 1 }],
    trials: [],
    events: [],
}

type Doubles = {
    readonly harness: jest.Mocked<ProgressHarnessPort>
    readonly streaks: jest.Mocked<StreakService>
    readonly reviews: jest.Mocked<ReviewQueueService>
    readonly practice: jest.Mocked<PracticeReadService>
    readonly lessons: jest.Mocked<LessonReadService>
    readonly openers: jest.Mocked<AttemptOpenerService>
    readonly attempts: jest.Mocked<AttemptReadService>
    readonly career: jest.Mocked<CareerReadsGateway>
}

/** The answers of every capability for a learner who finished one of two lessons. */
const answer = (d: Doubles): void => {
    d.harness.read.mockResolvedValue(HARNESS)
    d.streaks.summary.mockResolvedValue(STREAK)
    d.reviews.summary.mockResolvedValue({
        date: "2026-11-17",
        due: 4,
        overdue: 1,
        newAvailable: 0,
        goalDaily: 10,
        doneToday: 2,
    })
    d.practice.readiness.mockResolvedValue([
        { patternId: "arrays", title: "Arrays", problemCount: 3, acceptedCount: 3 },
        { patternId: "strings", title: "Strings", problemCount: 5, acceptedCount: 2 },
    ])
    d.lessons.catalog.mockResolvedValue([catalogItemOf("l1", "One"), catalogItemOf("l2", "Two")])
    d.openers.scores.mockResolvedValue([
        { lessonId: "l1", answered: 5, firstCorrect: 2, latestCorrect: 4, solved: 4, isPassed: false, questions: [] },
        { lessonId: "l2", answered: 0, firstCorrect: 0, latestCorrect: 0, solved: 0, isPassed: false, questions: [] },
    ])
    d.attempts.progress.mockImplementation(({ lessonId }) =>
        Promise.resolve({
            ...progressOf(lessonId, lessonId === "l1" ? 3 : 0),
            completedAt: lessonId === "l1" ? "2026-11-16T08:00:00.000Z" : null,
        }),
    )
    d.career.projects.mockResolvedValue({ projects: [], proved: [] })
    d.career.verifiedItems.mockResolvedValue([])
}

const build = async (isPremium: boolean) => {
    const entitlement = mock<ProgressEntitlementsPort>()
    const harness = mock<ProgressHarnessPort>()
    const streaks = mock<StreakService>()
    const reviews = mock<ReviewQueueService>()
    const practice = mock<PracticeReadService>()
    const lessons = mock<LessonReadService>()
    const openers = mock<AttemptOpenerService>()
    const attempts = mock<AttemptReadService>()
    const career = mock<CareerReadsGateway>()
    const logger = mock<Logger>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(isPremium)
    answer({ harness, streaks, reviews, practice, lessons, openers, attempts, career })
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProgressService,
            { provide: PROGRESS_ENTITLEMENTS, useValue: entitlement },
            { provide: StreakService, useValue: streaks },
            { provide: ReviewQueueService, useValue: reviews },
            { provide: PracticeReadService, useValue: practice },
            { provide: LessonReadService, useValue: lessons },
            { provide: AttemptReadService, useValue: attempts },
            { provide: AttemptOpenerService, useValue: openers },
            { provide: CAREER_READS_GATEWAY, useValue: career },
            { provide: PROGRESS_HARNESS, useValue: harness },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return {
        service: moduleRef.get(ProgressService),
        harness,
        reviews,
        practice,
        attempts,
        career,
        logger,
    }
}

const PROJECT: CareerProjectView = {
    id: "p1",
    name: "Shop",
    provedConceptCount: 2,
    practisingConceptCount: 3,
    conceptCount: 6,
    doneMilestoneCount: 1,
    milestoneCount: 3,
}

describe("ProgressService read", () => {
    it("builds the page from the streak, review, lessons with their opener and the harness", async () => {
        const { service } = await build(false)

        const view = await service.read({ learnerId: LEARNER, accessToken: TOKEN, locale: "en" })

        expect(view.plan).toBe("free")
        expect(view.ribbon).toMatchObject({ streak: 5, lessonsDone: 1 })
        expect(view.essentials).toMatchObject({
            lessonsTotal: 2,
            lessonsDone: 1,
            lessonsStarted: 1,
            beforeCorrect: 2,
            afterCorrect: 4,
        })
        expect(view.review).toMatchObject({ due: 4, overdue: 1, streak: 5 })
        expect(view.practice).toMatchObject({
            acceptedCount: 5,
            problemCount: 8,
            patternsDone: 1,
            patternsInProgress: 1,
        })
        expect(view.harness).toMatchObject({ buildsDone: 1, buildsTotal: 1 })
        expect(view.unavailable).toEqual([])
    })

    it("does not read projects for a learner without a subscription, and says they are locked", async () => {
        const { service, career } = await build(false)

        const view = await service.read({ learnerId: LEARNER, accessToken: TOKEN, locale: "vi" })

        expect(career.projects).not.toHaveBeenCalled()
        expect(view.projects).toBeNull()
        expect(view.projectsLocked).toBe(true)
    })

    it("reads each project of a subscriber with its practising concepts and the concepts proved", async () => {
        const { service, career } = await build(true)
        career.projects.mockResolvedValue({
            projects: [PROJECT],
            proved: [{ projectId: "p1", conceptId: "idempotency", provedAt: "2026-11-17T00:00:00.000Z" }],
        })

        const view = await service.read({ learnerId: LEARNER, accessToken: TOKEN, locale: "vi" })

        expect(view.projects).toMatchObject({
            conceptsProved: 2,
            conceptsPractising: 3,
            conceptsTotal: 6,
            milestonesDone: 1,
        })
        expect(career.projects).toHaveBeenCalledWith({ accessToken: TOKEN, locale: "vi" })
        expect(view.ribbon.provedConcepts).toBe(1)
        expect(view.activity[0]).toMatchObject({ kind: "concept-proved" })
    })
})

describe("ProgressService read sources", () => {
    it("lists a source that failed, logs it and still answers with the rest", async () => {
        const { service, reviews, harness, logger } = await build(false)
        const cause = new Error("review down")
        reviews.summary.mockRejectedValue(cause)
        harness.read.mockRejectedValue(new Error("harness down"))

        const view = await service.read({ learnerId: LEARNER, accessToken: TOKEN, locale: "vi" })

        expect(view.unavailable.toSorted()).toEqual(["harness", "review"])
        expect(view.review).toMatchObject({ due: 0, streak: 5 })
        expect(view.harness).toBeNull()
        expect(view.essentials).not.toBeNull()
        expect(logger.error).toHaveBeenCalledWith(ProgressLogEvent.SourceFailed, cause, { source: "review" })
    })

    it("counts a lesson whose progress cannot be read as not finished and logs it", async () => {
        const { service, logger, attempts } = await build(false)
        const cause = new Error("gone")
        attempts.progress.mockRejectedValue(cause)

        const view = await service.read({ learnerId: LEARNER, accessToken: TOKEN, locale: "vi" })

        expect(view.essentials?.lessonsDone).toBe(0)
        expect(view.essentials?.lessonsStarted).toBe(1)
        expect(logger.error).toHaveBeenCalledWith(ProgressLogEvent.LessonFailed, cause, { lessonId: "l1" })
    })

    it("puts the verified experience of the learner on the timeline", async () => {
        const { service, career } = await build(false)
        career.verifiedItems.mockResolvedValue([
            { itemId: "i1", title: "Line en", signedAt: "2026-11-16T00:00:00.000Z" },
        ])

        const view = await service.read({ learnerId: LEARNER, accessToken: TOKEN, locale: "en" })

        expect(career.verifiedItems).toHaveBeenCalledWith({ accessToken: TOKEN, locale: "en" })
        const verified = view.activity.filter((line) => line.kind === "experience-verified")
        expect(verified.map((line) => line.id)).toEqual(["item:i1"])
        expect(verified[0]?.title).toBe("Line en")
    })

    it("says projects and experience are unavailable when career-api does not answer, never that there are none", async () => {
        const { service, career } = await build(true)
        career.projects.mockRejectedValue(new Error("career down"))
        career.verifiedItems.mockRejectedValue(new Error("career down"))

        const view = await service.read({ learnerId: LEARNER, accessToken: TOKEN, locale: "vi" })

        expect(view.unavailable.toSorted()).toEqual(["experience", "projects"])
        expect(view.projects).toBeNull()
        expect(view.projectsLocked).toBe(false)
        expect(view.essentials).not.toBeNull()
    })
})
