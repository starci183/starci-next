import type { Type } from "@nestjs/common"
import { CareerNotificationsMessageModule } from "@features/reactors/career-notifications"
import { LearnerEntitlementsMessageModule } from "@features/reactors/learner-entitlements"
import { RelayResultsMessageModule } from "@features/reactors/relay-results"

/** The event bus reactors hosted by learning-worker: entitlement projection updates, the results paired devices uploaded and career notification delivery. */
export const reactorsModules = (): Array<Type<unknown>> => [
    LearnerEntitlementsMessageModule,
    CareerNotificationsMessageModule,
    RelayResultsMessageModule,
]
