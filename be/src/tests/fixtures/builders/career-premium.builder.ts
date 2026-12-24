import type { EntityManager } from "typeorm"
import { careerEntitlementsEntities } from "@modules/projections/career-entitlements"
import { entityOf } from "./lesson.builder"

const CareerEntitlementsProjectionEntity = entityOf(careerEntitlementsEntities, "CareerEntitlementsProjectionEntity")

/** When every row of a spec was written. */
const WRITTEN_AT = new Date("2026-01-01T00:00:00.000Z")

/** An end no run reaches, so Premium stays active under the real clock of a world. */
const FAR_END = new Date("2099-01-01T00:00:00.000Z")

/** The event a stored projection row names as its source. */
const SOURCE_EVENT_ID = "e0000000-0000-4000-8000-000000000002"

/** Gives a learner Premium as career-api knows it: the row the career worker writes from commerce's event. */
export const persistCareerPremium = async (manager: EntityManager | undefined, learnerId: string): Promise<void> => {
    await manager
        ?.createQueryBuilder(CareerEntitlementsProjectionEntity, "projections")
        .insert()
        .into(CareerEntitlementsProjectionEntity)
        .values({ learnerId, premiumUntil: FAR_END, sourceEventId: SOURCE_EVENT_ID, updatedAt: WRITTEN_AT })
        .execute()
}
