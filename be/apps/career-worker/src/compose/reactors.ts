import type { DynamicModule, Type } from "@nestjs/common"
import { CareerLabsMessageModule } from "@features/reactors/career-labs"
import { CareerProjectionsMessageModule } from "@features/reactors/career-projections"
import { CareerDisabledAccountsMessageModule } from "@features/reactors/career-disabled-accounts"
import { HarnessExperienceMessageModule } from "@features/reactors/harness-experience"
import { LessonProgressMessageModule } from "@features/reactors/lesson-progress"

/**
 * The event reactors of career-worker: consumes `learning.*` (including the harness, lesson and lab content the relay serves and what a learner proved),
 * `commerce.entitlement-*` and `identity.account-disabled` events to keep local career DB projections current, and makes the CV item of a
 * proved harness build.
 */
export const reactorsModules = (): Array<Type<unknown> | DynamicModule> => [
    CareerProjectionsMessageModule,
    CareerLabsMessageModule,
    CareerDisabledAccountsMessageModule,
    HarnessExperienceMessageModule,
    LessonProgressMessageModule,
]
