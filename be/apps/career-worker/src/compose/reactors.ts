import type { DynamicModule, Type } from "@nestjs/common"
import { CareerProjectionsMessageModule } from "@features/reactors/career-projections"
import { HarnessExperienceMessageModule } from "@features/reactors/harness-experience"

/** The event reactors of career-worker: consumes `learning.*` (including the harness and lesson content the relay serves) and `commerce.entitlement-*` events to keep local career DB projections current, and makes the CV item of a proved harness build. */
export const reactorsModules = (): Array<Type<unknown> | DynamicModule> => [
    CareerProjectionsMessageModule,
    HarnessExperienceMessageModule,
]
