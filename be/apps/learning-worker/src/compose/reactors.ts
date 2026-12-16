import type { Type } from "@nestjs/common"
import { CareerNotificationsReactorModule } from "@features/reactors/career-notifications"
import { LearnerEntitlementsReactorModule } from "@features/reactors/learner-entitlements"

/** The event bus reactors hosted by learning-worker: entitlement projection updates and career notification delivery. */
export const reactorsModules = (): Array<Type<unknown>> => [
    LearnerEntitlementsReactorModule,
    CareerNotificationsReactorModule,
]
