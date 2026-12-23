import { Module } from "@nestjs/common"
import { GetResetLinkUsableHandler } from "./application/get-reset-link-usable.handler"
import { GetViewerRolesHandler } from "./application/get-viewer-roles.handler"
import { GetWellKnownJwksHandler } from "./application/get-well-known-jwks.handler"
import { ConfigurableModuleClass } from "./identity.module-definition"

@Module({ providers: [GetResetLinkUsableHandler, GetViewerRolesHandler, GetWellKnownJwksHandler] })
/** Application handlers of the identity feature: what the signed-in learner may be shown by role, and whether a reset link still works. */
export class IdentityApiModule extends ConfigurableModuleClass {}
