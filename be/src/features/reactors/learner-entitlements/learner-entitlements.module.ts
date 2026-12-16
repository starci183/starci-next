import { Module } from "@nestjs/common"
import { RecomputeEntitlementGrantHandler } from "./application/recompute-entitlement-grant.handler"
import { RecomputeEntitlementRevokeHandler } from "./application/recompute-entitlement-revoke.handler"
import { ConfigurableModuleClass } from "./learner-entitlements.module-definition"

@Module({
    providers: [RecomputeEntitlementGrantHandler, RecomputeEntitlementRevokeHandler],
})
/** Application module of the learner-entitlements reactor feature. */
export class LearnerEntitlementsModule extends ConfigurableModuleClass {}
