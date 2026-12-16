import type { DynamicModule, Type } from "@nestjs/common"
import { CareerProjectionsReactorModule } from "@features/reactors/career-projections"

/** The event reactors of career-worker: consumes `learning.*` events to keep local career DB projections current. */
export const reactorsModules = (): Array<Type<unknown> | DynamicModule> => [CareerProjectionsReactorModule.register({})]
