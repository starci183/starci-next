import type { DynamicModule, Type } from "@nestjs/common"
import { CareerGraphqlModule } from "@features/api/career"
import { ProjectGraphqlModule } from "@features/api/project"
import { RelayGraphqlModule, RelayHttpModule } from "@features/api/relay"
import { RelayFeedGraphqlModule, RelayFeedHttpModule } from "@features/api/relay-feed"
import { GraphqlModule } from "@modules/platform/graphql"

/** The API doors of career-api: career, project, relay, and relay-feed over GraphQL and HTTP. */
export const apiModules = (): Array<Type<unknown> | DynamicModule> => [
    GraphqlModule.register({ isGlobal: true }),
    CareerGraphqlModule.register({}),
    ProjectGraphqlModule.register({}),
    RelayGraphqlModule.register({}),
    RelayHttpModule.register({}),
    RelayFeedGraphqlModule.register({}),
    RelayFeedHttpModule.register({}),
]
