import { Injectable, Optional } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { LessonContentService } from "@modules/domain/lesson"
import { ReviewScheduleService } from "@modules/domain/review"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import type { AttemptRow } from "./persistence/attempt.rows"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"
import { LessonCompletionEntity } from "./persistence/entities/lesson-completion.entity"

@Injectable()
/** Finishes a lesson: once every required activity is graded it records the completion and opens the 1, 7 and 21 day reviews. */
export class AttemptCompletionService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        private readonly content: LessonContentService,
        @Optional() private readonly review?: ReviewScheduleService,
    ) {}

    /**
     * When every required activity of the lesson version has a graded attempt (the reflect phase being the last), records the
     * completion once, the first instant staying, and opens the retrieval reviews from that instant. Opening them again is a
     * no-op, so a regrade of any activity repairs a review that failed to open. A lesson that requires nothing never completes.
     * Answers whether the lesson is complete.
     */
    async complete(row: AttemptRow): Promise<boolean> {
        const plan = await this.content.plan(row.lesson_id, row.lesson_version)
        const graded = await this.entityManager.find(LessonAttemptEntity, {
            where: {
                learnerId: row.learner_id,
                lessonId: row.lesson_id,
                lessonVersion: row.lesson_version,
                status: "graded",
            },
            select: { activityId: true },
            take: LIST_ROWS_MAX,
        })
        const done = new Set(graded.map((entry) => entry.activityId))
        if (plan.required.length === 0 || !plan.required.every((activityId) => done.has(activityId))) return false
        await this.entityManager
            .createQueryBuilder(LessonCompletionEntity, "c")
            .insert()
            .values({
                learnerId: row.learner_id,
                lessonId: row.lesson_id,
                lessonVersion: row.lesson_version,
                completedAt: this.clock.now(),
            })
            .orIgnore()
            .execute()
        const completion = await this.entityManager.findOne(LessonCompletionEntity, {
            where: { learnerId: row.learner_id, lessonId: row.lesson_id },
        })
        if (completion === null) return false
        await this.review?.enqueueLesson(
            row.learner_id,
            row.lesson_id,
            completion.lessonVersion,
            completion.completedAt,
        )
        return true
    }
}
