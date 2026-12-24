import { Module } from "@nestjs/common"
import { IdentityApiModule } from "../../identity.module"
import { ConfigurableModuleClass } from "./identity-graphql.module-definition"
import { ResetLinkUsableResolver } from "./reset-link-usable.resolver"
import { ViewerRolesResolver } from "./viewer-roles.resolver"

@Module({
    imports: [IdentityApiModule.register({})],
    providers: [ResetLinkUsableResolver, ViewerRolesResolver],
})
/** The GraphQL transport of the identity feature: the roles of the signed-in learner and the check of a reset link. */
export class IdentityGraphqlModule extends ConfigurableModuleClass {}
