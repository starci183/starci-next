import type { DynamicModule, Type } from "@nestjs/common"
import { HarnessCiHttpModule } from "@features/webhooks/harness-ci"

/** The signed CI webhook transport of learning-api: `/webhooks/harness-ci`. */
export const webhooksModules = (): Array<Type<unknown> | DynamicModule> => [
    HarnessCiHttpModule.register({}),
]
