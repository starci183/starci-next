import { PracticeSummaryProjectionEntity } from "./practice-summary.projection-entity"

/** TypeORM entity list for `practice-summary` projection. */
export const practiceSummaryProjectionEntities: ReadonlyArray<typeof PracticeSummaryProjectionEntity> = [
    PracticeSummaryProjectionEntity,
]

export { PracticeSummaryProjectionEntity } from "./practice-summary.projection-entity"
export { PracticeSummaryProjectionModule } from "./practice-summary.module"
export type { PracticeSummaryProjectionOptions } from "./practice-summary.options"
export { PracticeSummaryProjection } from "./practice-summary.projection"
export type { PracticeSummaryView, RecomputePracticeSummaryParams } from "./practice-summary.projection"
