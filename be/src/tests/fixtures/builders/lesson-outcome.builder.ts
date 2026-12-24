import type { EntityManager } from "typeorm"
import { attemptEntities } from "@modules/domain/attempt"
import { entityOf } from "./lesson.builder"

const LessonOutcomeLevelEntity = entityOf(attemptEntities, "LessonOutcomeLevelEntity")

/** One outcome a learner proved in a lesson. */
export interface StoredProvedOutcome {
    /** The learner. */
    readonly learnerId: string
    /** The lesson. */
    readonly lessonId: string
    /** The outcome. */
    readonly outcomeId: string
}

/** Stores an outcome proved at level 2 without telling anybody, as it stood before proofs travelled. */
export const persistProvedOutcome = async (
    manager: EntityManager | undefined,
    row: StoredProvedOutcome,
): Promise<void> => {
    await manager
        ?.createQueryBuilder(LessonOutcomeLevelEntity, "lesson_outcome_levels")
        .insert()
        .into(LessonOutcomeLevelEntity)
        .values({ ...row, understood: 2, proved: 2, updatedAt: new Date("2026-01-01T00:00:00.000Z") })
        .execute()
}
