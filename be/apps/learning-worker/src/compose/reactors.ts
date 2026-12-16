import type { Type } from "@nestjs/common"
import { CareerNotificationsMessageModule } from "@features/reactors/career-notifications"
import { LearnerEntitlementsMessageModule } from "@features/reactors/learner-entitlements"

/** The event bus reactors hosted by learning-worker: entitlement projection updates and career notification delivery. */
export const reactorsModules = (): Array<Type<unknown>> => [
    LearnerEntitlementsMessageModule,
    CareerNotificationsMessageModule,
]
