import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { LessonContentService } from "@modules/domain/lesson"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { addDays, dayOf } from "@modules/domain/streak"
import { ReviewStateEntity } from "./persistence/entities/review-state.entity"
import type { LessonReviewSlotView } from "./review.contracts"

/** Optional list of graded activity ids supplied when evaluating lesson completion. */
export type OptionalGradedActivities = ReadonlyArray<string> | undefined

@Injectable()
/**
 * The producer side of Essentials: when a lesson completes, its retrieval items fall due 1, 7 and 21 days later (the days the
 * teacher authored). Nothing else of review is scheduled by a lesson.
 */
export class ReviewScheduleService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        private readonly content: LessonContentService,
    ) {}

    /** Gives a learner the retrieval items of a lesson version, each due `afterDays` after the completion day. */
    async enqueueLesson(learnerId: string, lessonId: string, version: string, completedAt: Date): Promise<number> {
        const plan = await this.content.plan(lessonId, version)
        const now = this.clock.now()
        const completedOn = dayOf(completedAt)
        const created = await Promise.all(
            plan.retrieval.map(async (item): Promise<number> => {
                const inserted = await this.entityManager
                    .createQueryBuilder(ReviewStateEntity, "state")
                    .insert()
                    .into(ReviewStateEntity)
                    .values({
                        learnerId,
                        itemId: `retrieval:${lessonId}/${item.activityId}`,
                        source: "retrieval",
                        status: "learning",
                        step: 0,
                        dueOn: addDays(completedOn, item.afterDays),
                        addedBy: "lesson",
                        deckId: null,
                        lessonId,
                        activityId: item.activityId,
                        lessonVersion: version,
                        afterDays: item.afterDays,
                        suspendedFrom: null,
                        lastRevision: 0,
                        flippedRevision: 0,
                        createdAt: now,
                        updatedAt: now,
                    })
                    .orIgnore()
                    .returning("item_id")
                    .execute()
                return Array.isArray(inserted.raw) ? inserted.raw.length : 0
            }),
        )
        return created.reduce((total, count) => total + count, 0)
    }

    /** Schedules retrieval items once every required activity of the lesson version is in `gradedActivityIds`. */
    async onActivityGraded(
        learnerId: string,
        lessonId: string,
        version: string,
        gradedActivityIds: OptionalGradedActivities = undefined,
    ): Promise<boolean> {
        const plan = await this.content.plan(lessonId, version)
        if (plan.retrieval.length === 0) return false
        const done = new Set(gradedActivityIds ?? [])
        if (!plan.required.every((activityId) => done.has(activityId))) return false
        await this.enqueueLesson(learnerId, lessonId, version, this.clock.now())
        return true
    }

    /** The reviews a lesson opened for a learner (the 1, 7 and 21 day retrievals), soonest first. */
    async lessonSchedule(learnerId: string, lessonId: string): Promise<ReadonlyArray<LessonReviewSlotView>> {
        const rows = await this.entityManager.find(ReviewStateEntity, {
            where: { learnerId, lessonId, source: "retrieval" },
            order: { afterDays: "ASC", dueOn: "ASC", itemId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return rows.flatMap((row) =>
            row.activityId === null || row.afterDays === null
                ? []
                : [{ activityId: row.activityId, afterDays: row.afterDays, dueOn: row.dueOn, done: row.status === "done" }],
        )
    }
}
