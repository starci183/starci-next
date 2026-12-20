import { Module } from "@nestjs/common"
import { RecomputeCareerEntitlementGrantHandler } from "./application/recompute-entitlement-grant.handler"
import { RecomputeCareerEntitlementRevokeHandler } from "./application/recompute-entitlement-revoke.handler"
import { RecomputeCareerHarnessPackHandler } from "./application/recompute-harness-pack.handler"
import { RecomputeCareerLessonRunnableHandler } from "./application/recompute-lesson-runnable.handler"
import { RecomputeLessonCatalogHandler } from "./application/recompute-lesson-catalog.handler"
import { RecomputePracticeSummaryHandler } from "./application/recompute-practice-summary.handler"
import { ConfigurableModuleClass } from "./career-projections.module-definition"

@Module({
    providers: [
        RecomputeLessonCatalogHandler,
        RecomputePracticeSummaryHandler,
        RecomputeCareerEntitlementGrantHandler,
        RecomputeCareerEntitlementRevokeHandler,
        RecomputeCareerHarnessPackHandler,
        RecomputeCareerLessonRunnableHandler,
    ],
})
/** Application module of the career-projections reactor feature. */
export class CareerProjectionsModule extends ConfigurableModuleClass {}
