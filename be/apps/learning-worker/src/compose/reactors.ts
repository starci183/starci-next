import type { DynamicModule, Type } from "@nestjs/common"
import { CareerNotificationsMessageModule } from "@features/reactors/career-notifications"
import { LearnerEntitlementsMessageModule } from "@features/reactors/learner-entitlements"
import { LearningDisabledAccountsMessageModule } from "@features/reactors/learning-disabled-accounts"
import { ProjectStreakMessageModule } from "@features/reactors/project-streak"
import { RelayResultsMessageModule } from "@features/reactors/relay-results"

/**
 * The event bus reactors hosted by learning-worker: entitlement projection updates, career notification delivery, the streak of
 * project runs, the disabled accounts and the results paired devices uploaded.
 */
export const reactorsModules = (): Array<Type<unknown> | DynamicModule> => [
    LearnerEntitlementsMessageModule,
    CareerNotificationsMessageModule,
    ProjectStreakMessageModule,
    LearningDisabledAccountsMessageModule,
    RelayResultsMessageModule,
]
