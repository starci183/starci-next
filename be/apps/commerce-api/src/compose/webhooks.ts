import type { DynamicModule, Type } from "@nestjs/common"
import { PayosHttpModule } from "@features/webhooks/payos"
import { SepayHttpModule } from "@features/webhooks/sepay"
import { entityManagerToken } from "@modules/platform/database"
import { InboxModule } from "@modules/platform/inbox"

/** The signed payment webhook transports of commerce-api: `/webhooks/sepay` and `/webhooks/payos`. */
export const webhooksModules = (): Array<Type<unknown> | DynamicModule> => [
    InboxModule.register({ isGlobal: true, connection: entityManagerToken("commerce") }),
    SepayHttpModule.register({}),
    PayosHttpModule.register({}),
]
