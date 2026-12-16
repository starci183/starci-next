import { LearnerEntitlementsProjectionEntity } from "./learner-entitlements.projection-entity"

/** TypeORM entity list for `learner-entitlements` projection. */
export const learnerEntitlementsProjectionEntities: ReadonlyArray<typeof LearnerEntitlementsProjectionEntity> = [
    LearnerEntitlementsProjectionEntity,
]

export { LearnerEntitlementsProjectionEntity } from "./learner-entitlements.projection-entity"
export { LearnerEntitlementsProjectionModule } from "./learner-entitlements.module"
export type { LearnerEntitlementsProjectionOptions } from "./learner-entitlements.options"
export { LearnerEntitlementsProjection } from "./learner-entitlements.projection"
export type {
    RecomputeEntitlementGrantParams,
    RecomputeEntitlementRevokeParams,
} from "./learner-entitlements.projection"
