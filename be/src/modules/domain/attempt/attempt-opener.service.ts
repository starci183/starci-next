import { Injectable } from "@nestjs/common"
import { In, Like, type EntityManager } from "typeorm"
import { LESSON_OPENER_SIZE } from "@modules/domain/lesson"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"

/** The most lessons one read scores: a topic page lists fewer. */
export const OPENER_LESSONS_MAX = 50

/** One opener question of a learner: right the first time, right now, and how often answered. */
export interface OpenerQuestionScoreView {
    /** The activity id, `opener.<question id>`. */
    readonly activityId: string
    /** Whether the first graded answer was right (the "before"). */
    readonly firstCorrect: boolean
    /** Whether the newest graded answer is right (the "after"). */
    readonly latestCorrect: boolean
    /** Whether any graded answer is right: a wrong pick may be picked again until the right one, which solves the question. */
    readonly isSolved: boolean
    /** The graded answers given. */
    readonly attempts: number
}

/** The opener of one lesson for a learner: how many questions were answered, right before and right now. */
export interface OpenerScoreView {
    /** The lesson. */
    readonly lessonId: string
    /** The questions answered at least once. */
    readonly answered: number
    /** The questions right the first time. */
    readonly firstCorrect: number
    /** The questions right now. */
    readonly latestCorrect: number
    /** The questions picked right at least once. */
    readonly solved: number
    /** True once every question of the opener is solved: the opener is passed. */
    readonly isPassed: boolean
    /** Each answered question. */
    readonly questions: ReadonlyArray<OpenerQuestionScoreView>
}

/** What an opener read is given. */
export interface OpenerScoresParams {
    /** The learner who asks. */
    readonly learnerId: string
    /** The lessons to score. */
    readonly lessonIds: ReadonlyArray<string>
}

const isCorrectResult = (result: LessonAttemptEntity["result"]): boolean =>
    result !== null && "correct" in result && result.correct === true

@Injectable()
/**
 * Scores the five-question opener of lessons from the graded choice attempts stored under `opener.<question id>`: the first
 * answer of each question is the "before", the newest the "after", and a question picked right once is solved; the opener is passed
 * once its five questions are solved. A lesson the learner never opened is answered with zeros.
 */
export class AttemptOpenerService {
    constructor(@InjectEntityManagerOf("core") private readonly entityManager: EntityManager) {}

    /** The opener of each asked lesson, in the asked order. */
    async scores(params: OpenerScoresParams): Promise<ReadonlyArray<OpenerScoreView>> {
        const lessonIds = [...new Set(params.lessonIds)].slice(0, OPENER_LESSONS_MAX)
        const rows =
            lessonIds.length === 0
                ? []
                : await this.entityManager.find(LessonAttemptEntity, {
                      where: {
                          learnerId: params.learnerId,
                          lessonId: In(lessonIds),
                          activityId: Like("opener.%"),
                          status: "graded",
                      },
                      order: { lessonId: "ASC", activityId: "ASC", submittedAt: "ASC", revision: "ASC" },
                      take: LIST_ROWS_MAX,
                  })
        const grouped = new Map<string, Map<string, Array<LessonAttemptEntity>>>()
        for (const row of rows) {
            const byActivity = grouped.get(row.lessonId) ?? new Map<string, Array<LessonAttemptEntity>>()
            const list = byActivity.get(row.activityId) ?? []
            list.push(row)
            byActivity.set(row.activityId, list)
            grouped.set(row.lessonId, byActivity)
        }
        return lessonIds.map((lessonId) => {
            const byActivity = grouped.get(lessonId) ?? new Map<string, Array<LessonAttemptEntity>>()
            const questions: Array<OpenerQuestionScoreView> = [...byActivity.entries()].map(([activityId, list]) => ({
                activityId,
                firstCorrect: isCorrectResult(list[0]?.result ?? null),
                latestCorrect: isCorrectResult(list.at(-1)?.result ?? null),
                isSolved: list.some((entry) => isCorrectResult(entry.result)),
                attempts: list.length,
            }))
            const solved = questions.filter((question) => question.isSolved).length
            return {
                lessonId,
                answered: questions.length,
                firstCorrect: questions.filter((question) => question.firstCorrect).length,
                latestCorrect: questions.filter((question) => question.latestCorrect).length,
                solved,
                isPassed: solved >= LESSON_OPENER_SIZE,
                questions,
            }
        })
    }
}
