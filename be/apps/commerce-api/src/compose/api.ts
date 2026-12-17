import type { DynamicModule, Type } from "@nestjs/common"
import { CommerceGraphqlModule } from "@features/api/commerce"
import { GraphqlModule } from "@modules/platform/graphql"

/** The API transports of commerce-api: GraphQL endpoint and commerce GraphQL doors. */
export const apiModules = (): Array<Type<unknown> | DynamicModule> => [
    GraphqlModule.register({ isGlobal: true }),
    CommerceGraphqlModule.register({}),
]
