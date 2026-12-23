import type { EntityManager } from "typeorm"
import { learnerEntitlementsEntities } from "@modules/projections/learner-entitlements"
import { entityOf } from "./lesson.builder"

const LearnerEntitlementsProjectionEntity = entityOf(
    learnerEntitlementsEntities,
    "LearnerEntitlementsProjectionEntity",
)

/** When every row of a spec was written. */
const WRITTEN_AT = new Date("2026-01-01T00:00:00.000Z")

/** An end no run reaches, so Premium stays active under the real clock of a world. */
const FAR_END = new Date("2099-01-01T00:00:00.000Z")

/** The event a stored projection row names as its source. */
const SOURCE_EVENT_ID = "e0000000-0000-4000-8000-000000000001"

/** Gives a learner Premium as the core database knows it: the row the learning worker writes from commerce's event. */
export const persistLearningPremium = async (manager: EntityManager | undefined, learnerId: string): Promise<void> => {
    await manager
        ?.createQueryBuilder(LearnerEntitlementsProjectionEntity, "projections")
        .insert()
        .into(LearnerEntitlementsProjectionEntity)
        .values({ learnerId, premiumUntil: FAR_END, sourceEventId: SOURCE_EVENT_ID, updatedAt: WRITTEN_AT })
        .execute()
}
