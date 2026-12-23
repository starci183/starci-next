import type { Type } from "@nestjs/common"
import { CareerNotificationsMessageModule } from "@features/reactors/career-notifications"
import { LearnerEntitlementsMessageModule } from "@features/reactors/learner-entitlements"
import { ProjectStreakMessageModule } from "@features/reactors/project-streak"

/** The event bus reactors hosted by learning-worker: entitlement projection updates, career notification delivery and the streak of project runs. */
export const reactorsModules = (): Array<Type<unknown>> => [
    LearnerEntitlementsMessageModule,
    CareerNotificationsMessageModule,
    ProjectStreakMessageModule,
]
