import { Module, type DynamicModule } from "@nestjs/common"
import { APP_FILTER, APP_GUARD } from "@nestjs/core"
import { AuthGuard, CredentialGuard } from "@modules/domain/identity"
import { passportKit } from "@modules/integrations/passport"
import { ErrorsFilter } from "@modules/platform/errors"
import { OriginGuard, RateLimitGuard } from "@modules/platform/http-security"
import { apiModules } from "./compose/api"
import { identityModules } from "./compose/identity"
import { integrationsModules, integrationsProviders } from "./compose/integrations"
import { platformModules } from "./compose/platform"
import { systemModules } from "./compose/system"
import type { IdentityApiOptions } from "./identity-api.options"

@Module({})
/** Composition root of the identity-api microservice: spreads the compose groups and binds the four global guards in order. */
export class AppModule {
    /** Builds the module from options parsed once at boot; nothing here reads the environment. */
    static register(options: IdentityApiOptions): DynamicModule {
        const passport = passportKit(options.passport)
        return {
            module: AppModule,
            imports: [
                ...platformModules(options),
                ...integrationsModules(options),
                ...identityModules(options, passport.verify),
                ...apiModules(),
                ...systemModules(),
            ],
            providers: [
                ...integrationsProviders(options, passport.verify),
                { provide: APP_FILTER, useClass: ErrorsFilter },
                { provide: APP_GUARD, useClass: RateLimitGuard },
                { provide: APP_GUARD, useClass: OriginGuard },
                { provide: APP_GUARD, useClass: CredentialGuard },
                { provide: APP_GUARD, useClass: AuthGuard },
            ],
        }
    }
}
