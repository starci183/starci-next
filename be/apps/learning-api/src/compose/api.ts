import type { DynamicModule, Type } from "@nestjs/common"
import { AttemptGraphqlModule } from "@features/api/attempt"
import { CourseGraphqlModule } from "@features/api/course"
import { HarnessGraphqlModule } from "@features/api/harness"
import { HubGraphqlModule } from "@features/api/hub"
import { IncidentGraphqlModule } from "@features/api/incident"
import { LessonGraphqlModule, LessonHttpModule } from "@features/api/lesson"
import { McpGraphqlModule, McpHttpModule } from "@features/api/mcp"
import { NotificationGraphqlModule } from "@features/api/notification"
import { PathGraphqlModule } from "@features/api/path"
import { PracticeGraphqlModule } from "@features/api/practice"
import { ProgressGraphqlModule } from "@features/api/progress"
import { ReviewGraphqlModule } from "@features/api/review"
import { GraphqlModule } from "@modules/platform/graphql"

/** The API transports of learning-api: all learning GraphQL and HTTP doors plus `/mcp`. */
export const apiModules = (): Array<Type<unknown> | DynamicModule> => [
    GraphqlModule.register({ isGlobal: true }),
    LessonGraphqlModule.register({}),
    LessonHttpModule.register({}),
    CourseGraphqlModule.register({}),
    AttemptGraphqlModule.register({}),
    ReviewGraphqlModule.register({}),
    HubGraphqlModule.register({}),
    ProgressGraphqlModule.register({}),
    PathGraphqlModule.register({}),
    HarnessGraphqlModule.register({}),
    IncidentGraphqlModule.register({}),
    PracticeGraphqlModule.register({}),
    NotificationGraphqlModule.register({}),
    McpGraphqlModule.register({}),
    McpHttpModule.register({}),
]
