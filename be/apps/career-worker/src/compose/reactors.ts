import type { DynamicModule, Type } from "@nestjs/common"
import { CareerProjectionsMessageModule } from "@features/reactors/career-projections"
import { LessonProgressMessageModule } from "@features/reactors/lesson-progress"

/** The event reactors of career-worker: consumes `learning.*` (including the harness and lesson content the relay serves) and `commerce.entitlement-*` events to keep local career DB projections current. */
export const reactorsModules = (): Array<Type<unknown> | DynamicModule> => [
    CareerProjectionsMessageModule,
    LessonProgressMessageModule,
]
