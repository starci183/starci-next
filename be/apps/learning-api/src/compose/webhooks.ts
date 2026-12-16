import type { DynamicModule, Type } from "@nestjs/common"
import { HarnessCiHttpModule } from "@features/webhooks/harness-ci"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { InboxModule } from "@modules/platform/inbox"

/** The signed CI webhook transport of learning-api: `/webhooks/harness-ci`. */
export const webhooksModules = (): Array<Type<unknown> | DynamicModule> => [
    InboxModule.register({ isGlobal: true, connection: CORE_ENTITY_MANAGER }),
    HarnessCiHttpModule.register({}),
]
