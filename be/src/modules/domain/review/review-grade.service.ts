import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { StreakService, addDays, dayOf } from "@modules/domain/streak"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { ReviewError, ReviewErrorCode } from "./errors/review.error"
import { ReviewCardEntity } from "./persistence/entities/review-card.entity"
import { ReviewDeckEntity } from "./persistence/entities/review-deck.entity"
import { ReviewReviewEntity } from "./persistence/entities/review-review.entity"
import { ReviewSettingsEntity } from "./persistence/entities/review-settings.entity"
import { ReviewStateEntity } from "./persistence/entities/review-state.entity"
import { InjectReviewScheduler } from "./review-scheduler.port"
import type { ReviewScheduler, ScheduleResult } from "./review-scheduler.policy"
import { ReviewLogEvent } from "./review.log-events"
import { REVIEW_GOAL_DEFAULT, REVIEW_GRADES, type ReviewGrade, type ReviewGradeView } from "./review.contracts"

/** What a grade is given. */
export interface GradeReviewParams {
    /** The learner. */
    readonly learnerId: string
    /** The item. */
    readonly itemId: string
    /** The revision: the one after the newest stored review of the item. */
    readonly revision: number
    /** The self-grade. */
    readonly grade: string
    /** Whether the learner picked the hidden term in the cloze check, when they checked. */
    readonly clozeCorrect?: boolean | null | undefined
}

@Injectable()
/**
 * The only writer of the schedule: it stores every self-grade once per item and revision, moves the item on the scheduler's
 * ladder in the same transaction, and reports the day to the streak when the last item due today is done.
 */
export class ReviewGradeService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectReviewScheduler() private readonly scheduler: ReviewScheduler,
        @InjectLogger() private readonly logger: Logger,
        private readonly streak: StreakService,
    ) {}

    /**
     * Stores the self-grade of a revealed item and schedules the next review. A resend of the same revision with the same grade
     * changes nothing; another grade under it is a conflict; a grade before the flip or the written answer is refused.
     */
    async grade(params: GradeReviewParams): Promise<ReviewGradeView> {
        const grade = REVIEW_GRADES.find((known) => known === params.grade.toLowerCase())
        if (grade === undefined) throw new ReviewError({ code: ReviewErrorCode.GradeInvalid })
        await this.requireAccess(params.learnerId, params.itemId)
        const now = this.clock.now()
        const today = dayOf(now)
        await this.entityManager.transaction(async (manager) => {
            const state = await manager.findOne(ReviewStateEntity, {
                where: { learnerId: params.learnerId, itemId: params.itemId },
                lock: { mode: "pessimistic_write" },
            })
            if (state === null) throw new ReviewError({ code: ReviewErrorCode.ItemNotFound })
            const stored = await manager.findOne(ReviewReviewEntity, {
                where: { learnerId: params.learnerId, itemId: params.itemId, revision: params.revision },
            })
            if (stored !== null) {
                if (stored.grade !== grade) throw new ReviewError({ code: ReviewErrorCode.RevisionConflict })
                return
            }
            if (params.revision !== state.lastRevision + 1)
                throw new ReviewError({ code: ReviewErrorCode.RevisionConflict })
            if (state.flippedRevision !== params.revision) throw new ReviewError({ code: ReviewErrorCode.NotFlipped })
            await manager.insert(ReviewReviewEntity, {
                learnerId: params.learnerId,
                itemId: params.itemId,
                revision: params.revision,
                grade,
                clozeCorrect: params.clozeCorrect ?? null,
                answeredAt: now,
                answeredOn: today,
            })
            const next = this.next(state, grade)
            await manager.update(
                ReviewStateEntity,
                { learnerId: params.learnerId, itemId: params.itemId },
                {
                    status: next.status,
                    step: next.step,
                    dueOn: addDays(today, next.intervalDays),
                    lastRevision: params.revision,
                    updatedAt: now,
                },
            )
        })
        const view = await this.view(params.learnerId, params.itemId, today)
        if (view.remainingToday === 0) await this.reportDay(params.learnerId, today)
        return view
    }

    private next(state: ReviewStateEntity, grade: ReviewGrade): ScheduleResult {
        if (state.source === "retrieval") {
            const planned = this.scheduler.scheduleRetrieval(grade)
            return { status: planned.status, step: state.step, intervalDays: planned.intervalDays }
        }
        return this.scheduler.schedule({ step: state.step }, grade)
    }

    private async requireAccess(learnerId: string, itemId: string): Promise<void> {
        const state = await this.entityManager.findOne(ReviewStateEntity, { where: { learnerId, itemId } })
        if (state === null) throw new ReviewError({ code: ReviewErrorCode.ItemNotFound })
        if (state.source !== "flashcard") return
        if (state.deckId === null) throw new ReviewError({ code: ReviewErrorCode.ItemNotFound })
        const deck = await this.entityManager.findOne(ReviewDeckEntity, { where: { deckId: state.deckId } })
        if (deck === null) throw new ReviewError({ code: ReviewErrorCode.ItemNotFound })
        const card = await this.entityManager.findOne(ReviewCardEntity, {
            where: { itemId, deckId: deck.deckId, version: deck.liveVersion },
        })
        if (card === null) throw new ReviewError({ code: ReviewErrorCode.ItemNotFound })
    }

    private async view(learnerId: string, itemId: string, today: string): Promise<ReviewGradeView> {
        const [state, settings, done, remaining] = await Promise.all([
            this.entityManager.findOne(ReviewStateEntity, { where: { learnerId, itemId } }),
            this.entityManager.findOne(ReviewSettingsEntity, { where: { learnerId } }),
            this.entityManager.count(ReviewReviewEntity, { where: { learnerId, answeredOn: today } }),
            this.entityManager
                .createQueryBuilder(ReviewStateEntity, "s")
                .leftJoin(ReviewDeckEntity, "d", "d.deck_id = s.deck_id")
                .leftJoin(ReviewCardEntity, "c", "c.item_id = s.item_id AND c.version = d.live_version")
                .where(
                    "s.learner_id = :learnerId AND s.status IN (:...statuses) AND s.due_on <= :today AND (s.source = :retrieval OR c.item_id IS NOT NULL)",
                    { learnerId, statuses: ["learning", "review"], today, retrieval: "retrieval" },
                )
                .getCount(),
        ])
        if (state === null) throw new ReviewError({ code: ReviewErrorCode.ItemNotFound })
        return {
            itemId,
            status: state.status,
            step: state.step,
            dueOn: state.dueOn,
            goal: { daily: settings?.dailyGoal ?? REVIEW_GOAL_DEFAULT, done },
            remainingToday: remaining,
        }
    }

    /** Tells the streak that the learner finished everything due today; the day is its own action id, so a repeat counts once. */
    private async reportDay(learnerId: string, day: string): Promise<void> {
        try {
            await this.streak.recordStreakAction(learnerId, "review", "review-due-done", {
                actionId: `review-due-done:${day}`,
                sourceRef: `review:${day}`,
            })
        } catch (cause) {
            this.logger.error(ReviewLogEvent.StreakReportFailed, cause, { day })
        }
    }
}
