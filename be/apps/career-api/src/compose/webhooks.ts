import type { DynamicModule, Type } from "@nestjs/common"
import { ProbeSinkHttpModule } from "@features/webhooks/probe-sink"
import { ProjectCiHttpModule } from "@features/webhooks/project-ci"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { InboxModule } from "@modules/platform/inbox"

/** The signed webhook transports of career-api: `/webhooks/project-ci` and `/probe-sink/:id`. */
export const webhooksModules = (): Array<Type<unknown> | DynamicModule> => [
    InboxModule.register({ isGlobal: true, connection: CAREER_ENTITY_MANAGER }),
    ProjectCiHttpModule.register({}),
    ProbeSinkHttpModule.register({}),
]
