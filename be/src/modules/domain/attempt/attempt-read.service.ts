import { Injectable, Optional } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { LessonContentService, LessonReadService, type LessonOutline } from "@modules/domain/lesson"
import { ReviewScheduleService } from "@modules/domain/review"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import type {
    AttemptLookupParams,
    AttemptView,
    LessonProgressView,
    OutcomeStateView,
    ProgressLookupParams,
} from "./attempt.contracts"
import { newestVersionOf, toAttemptView, toProgressView } from "./attempt.mapper"
import { AttemptError, AttemptErrorCode } from "./errors/attempt.error"
import { outcomeStateOf, type LatestByActivity } from "./outcome-state.policy"
import { phasesOf } from "./phase-state.policy"
import type { ActivityProgressRow, AttemptRow, OutcomeRow, SimulationProgressRow } from "./persistence/attempt.rows"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"
import { LessonCompletionEntity } from "./persistence/entities/lesson-completion.entity"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"
import { LessonSimulationProgressEntity } from "./persistence/entities/lesson-simulation-progress.entity"
import { withExpectedNotes } from "./rubric-grading.policy"

const toAttemptRow = (entity: LessonAttemptEntity): AttemptRow => ({
    attempt_id: entity.attemptId,
    learner_id: entity.learnerId,
    lesson_id: entity.lessonId,
    lesson_version: entity.lessonVersion,
    activity_id: entity.activityId,
    revision: entity.revision,
    kind: entity.kind,
    phase: entity.phase,
    locale: entity.locale,
    is_diagnostic: entity.isDiagnostic,
    answer: entity.answer,
    status: entity.status,
    result: entity.result,
    failure_code: entity.failureCode,
    submitted_at: entity.submittedAt,
    graded_at: entity.gradedAt,
})

/** A grade stored before graders wrote notes takes the expected evidence of its criteria, so the learner always reads one line. */
const notedRow = (row: ActivityProgressRow, outline: LessonOutline): ActivityProgressRow => {
    const evidence = outline.activities.find((activity) => activity.id === row.activity_id)?.expectedEvidence
    return row.result === null || evidence === undefined
        ? row
        : { ...row, result: withExpectedNotes(row.result, evidence) }
}

const outcomesOf = (
    outline: LessonOutline,
    rows: ReadonlyArray<OutcomeRow>,
    latest: LatestByActivity,
    isCompleted: boolean,
): Array<OutcomeStateView> => {
    const levelsOf = new Map(rows.map((row) => [row.outcome_id, row]))
    const extra = rows.filter((row) => !outline.outcomeIds.includes(row.outcome_id)).map((row) => row.outcome_id)
    return [...outline.outcomeIds, ...extra].map((id) => ({
        id,
        understood: levelsOf.get(id)?.understood ?? 0,
        proved: levelsOf.get(id)?.proved ?? 0,
        state: outcomeStateOf(id, outline, latest, isCompleted),
    }))
}

const summarizeActivities = (attempts: ReadonlyArray<LessonAttemptEntity>): Array<ActivityProgressRow> => {
    const grouped = new Map<string, Array<LessonAttemptEntity>>()
    for (const attempt of attempts) {
        const list = grouped.get(attempt.activityId) ?? []
        list.push(attempt)
        grouped.set(attempt.activityId, list)
    }
    return [...grouped.values()].flatMap((list) => {
        const newest = list[0]
        return newest === undefined ? [] : [{ ...toAttemptRow(newest), attempts: list.length }]
    })
}

@Injectable()
/** Serves a learner their own attempts and their progress in a lesson; another learner's attempt is not found. */
export class AttemptReadService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        private readonly lessons: LessonReadService,
        private readonly content: LessonContentService,
        @Optional() private readonly review?: ReviewScheduleService,
    ) {}

    /** One attempt of the learner with its status and, once graded, its result. */
    async find(params: AttemptLookupParams): Promise<AttemptView> {
        const row = await this.entityManager.findOne(LessonAttemptEntity, {
            where: { learnerId: params.learnerId, attemptId: params.attemptId },
        })
        if (row === null) throw new AttemptError({ code: AttemptErrorCode.NotFound })
        return toAttemptView(toAttemptRow(row))
    }

    /**
     * Everything the step pages need after a reload: the newest attempt of each activity whole (the answer, the grade and the
     * notes on what is missing), each phase open or done, each outcome not started, learning, mastered or needing review, the
     * simulation positions, when the lesson was finished and the reviews that opened. A lesson that is not live is not found.
     */
    async progress(params: ProgressLookupParams): Promise<LessonProgressView> {
        const locale = params.locale ?? "vi"
        const live = await this.lessons.find({ id: params.lessonId, locale, learnerId: params.learnerId })
        const [outcomeEntities, attemptEntities, completionEntity, simulationEntities] = await Promise.all([
            this.entityManager.find(LessonOutcomeLevelEntity, {
                where: { learnerId: params.learnerId, lessonId: params.lessonId },
                order: { outcomeId: "ASC" },
                take: LIST_ROWS_MAX,
            }),
            this.entityManager.find(LessonAttemptEntity, {
                where: { learnerId: params.learnerId, lessonId: params.lessonId },
                order: { activityId: "ASC", submittedAt: "DESC", revision: "DESC" },
                take: LIST_ROWS_MAX,
            }),
            this.entityManager.findOne(LessonCompletionEntity, {
                where: { learnerId: params.learnerId, lessonId: params.lessonId },
            }),
            this.entityManager.find(LessonSimulationProgressEntity, {
                where: { learnerId: params.learnerId, lessonId: params.lessonId },
                order: { activityId: "ASC" },
                take: LIST_ROWS_MAX,
            }),
        ])
        const outcomeRows: Array<OutcomeRow> = outcomeEntities.map((e) => ({
            outcome_id: e.outcomeId,
            understood: e.understood,
            proved: e.proved,
        }))
        const activityRows = summarizeActivities(attemptEntities)
        const simulations: Array<SimulationProgressRow> = simulationEntities.map((s) => ({
            activity_id: s.activityId,
            current_state_id: s.currentStateId,
            action_ids: s.actionIds,
            tried_transition_ids: s.triedTransitionIds,
            updated_at: s.updatedAt,
        }))
        const outline = await this.content.outline(
            params.lessonId,
            newestVersionOf(activityRows) ?? live.version,
            locale,
        )
        const completedAt = completionEntity?.completedAt ?? null
        const activities = activityRows.map((row) => notedRow(row, outline))
        const latest: LatestByActivity = new Map(activities.map((row) => [row.activity_id, toAttemptView(row)]))
        const reviews =
            completedAt === null ? [] : ((await this.review?.lessonSchedule(params.learnerId, params.lessonId)) ?? [])
        return toProgressView({
            lessonId: params.lessonId,
            outcomes: outcomesOf(outline, outcomeRows, latest, completedAt !== null),
            phases: phasesOf(outline, latest, completedAt !== null),
            activities,
            completedAt,
            simulations,
            reviews,
        })
    }
}
