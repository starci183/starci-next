import { Injectable } from "@nestjs/common"
import { In, Like, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"
import { LessonHintUseEntity } from "./persistence/entities/lesson-hint-use.entity"
import { LessonSectionReadEntity } from "./persistence/entities/lesson-section-read.entity"

/** The scenarios whose hint a learner asked for, by lesson. */
export type HintUsesByLesson = ReadonlyMap<string, ReadonlySet<string>>

const isCorrectResult = (result: LessonAttemptEntity["result"]): boolean =>
    result !== null && "correct" in result && result.correct === true

@Injectable()
/**
 * The small learner marks of a four-part lesson: the scenario hints asked for (assisted mark), the article sections marked as read
 * (clears the careful-reading mark), and whether each challenge essence question is right now. Every write is idempotent.
 */
export class AttemptMarkService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Records that the learner asked for the hint of a scenario; asking again changes nothing. */
    async useHint(learnerId: string, lessonId: string, scenarioId: string): Promise<void> {
        await this.entityManager
            .createQueryBuilder(LessonHintUseEntity, "h")
            .insert()
            .values({ learnerId, lessonId, scenarioId, usedAt: this.clock.now() })
            .orIgnore()
            .execute()
    }

    /** The scenarios whose hint the learner asked for in each of some lessons. */
    async hintUses(learnerId: string, lessonIds: ReadonlyArray<string>): Promise<HintUsesByLesson> {
        const rows =
            lessonIds.length === 0
                ? []
                : await this.entityManager.find(LessonHintUseEntity, {
                      where: { learnerId, lessonId: In([...lessonIds]) },
                      order: { lessonId: "ASC", scenarioId: "ASC" },
                      take: LIST_ROWS_MAX,
                  })
        const byLesson = new Map<string, Set<string>>()
        for (const row of rows) {
            const set = byLesson.get(row.lessonId) ?? new Set<string>()
            set.add(row.scenarioId)
            byLesson.set(row.lessonId, set)
        }
        return byLesson
    }

    /** Records that the learner marked a section of a lesson as read; marking again changes nothing. */
    async markSectionRead(learnerId: string, lessonId: string, sectionId: string): Promise<void> {
        await this.entityManager
            .createQueryBuilder(LessonSectionReadEntity, "s")
            .insert()
            .values({ learnerId, lessonId, sectionId, readAt: this.clock.now() })
            .orIgnore()
            .execute()
    }

    /** The ids of the sections the learner marked as read in a lesson, oldest first. */
    async readSectionIds(learnerId: string, lessonId: string): Promise<ReadonlyArray<string>> {
        const rows = await this.entityManager.find(LessonSectionReadEntity, {
            where: { learnerId, lessonId },
            order: { readAt: "ASC", sectionId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => row.sectionId)
    }

    /**
     * The challenge essence questions the learner answered in each of some lessons, each with whether its newest graded answer is
     * right; the key is the activity id `challenge.<challenge id>.<question id>`.
     */
    async challengeChoices(
        learnerId: string,
        lessonIds: ReadonlyArray<string>,
    ): Promise<ReadonlyMap<string, ReadonlyMap<string, boolean>>> {
        const rows =
            lessonIds.length === 0
                ? []
                : await this.entityManager.find(LessonAttemptEntity, {
                      where: {
                          learnerId,
                          lessonId: In([...lessonIds]),
                          activityId: Like("challenge.%"),
                          status: "graded",
                      },
                      order: { lessonId: "ASC", activityId: "ASC", submittedAt: "DESC", revision: "DESC" },
                      take: LIST_ROWS_MAX,
                  })
        const byLesson = new Map<string, Map<string, boolean>>()
        for (const row of rows) {
            const lessonMap = byLesson.get(row.lessonId) ?? new Map<string, boolean>()
            if (!lessonMap.has(row.activityId)) {
                lessonMap.set(row.activityId, isCorrectResult(row.result))
            }
            byLesson.set(row.lessonId, lessonMap)
        }
        return byLesson
    }
}
