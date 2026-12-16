import type { DynamicModule, Type } from "@nestjs/common"
import { AuthHttpModule } from "@features/api/auth"
import { IdentityGraphqlModule } from "@features/api/identity"
import { ProfileGraphqlModule } from "@features/api/profile"
import { GraphqlModule } from "@modules/platform/graphql"
import { WellKnownJwksHttpModule } from "./well-known-jwks.module"

/** The API transports of identity-api: `/auth/*` HTTP, `/.well-known/jwks.json`, and `identity` & `profile` GraphQL doors. */
export const apiModules = (): Array<Type<unknown> | DynamicModule> => [
    GraphqlModule.register({ isGlobal: true }),
    AuthHttpModule.register({}),
    WellKnownJwksHttpModule,
    IdentityGraphqlModule.register({}),
    ProfileGraphqlModule.register({}),
]
