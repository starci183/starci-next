import { Module } from "@nestjs/common"
import { IdentityApiModule } from "../../identity.module"
import { ConfigurableModuleClass } from "./identity-http.module-definition"
import { WellKnownJwksController } from "./well-known-jwks.controller"

@Module({
    imports: [IdentityApiModule.register({})],
    controllers: [WellKnownJwksController],
})
/** The HTTP transport of the identity feature: the standard OIDC JWKS discovery endpoint. */
export class IdentityHttpModule extends ConfigurableModuleClass {}
