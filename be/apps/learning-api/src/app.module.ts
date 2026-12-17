import { Module, type DynamicModule } from "@nestjs/common"
import { APP_FILTER, APP_GUARD } from "@nestjs/core"
import { AuthGuard, CredentialGuard } from "@modules/domain/identity"
import { ErrorsFilter } from "@modules/platform/errors"
import { OriginGuard, RateLimitGuard } from "@modules/platform/http-security"
import { createJwksVerifier } from "@modules/integrations/keycloak"
import { PassportErrorCode } from "@modules/integrations/passport"
import { apiModules } from "./compose/api"
import { integrationsModules } from "./compose/integrations"
import { learningModules } from "./compose/learning"
import { platformModules } from "./compose/platform"
import { systemModules } from "./compose/system"
import { webhooksModules } from "./compose/webhooks"
import type { LearningApiOptions } from "./learning-api.options"

@Module({})
/** Composition root of learning-api: spreads the compose groups and binds the global error filter and four guards in order. */
export class AppModule {
    /** Builds the module from options parsed once at boot; nothing here reads the environment. */
    static register(options: LearningApiOptions): DynamicModule {
        const verifyAccessToken = createJwksVerifier(options.jwks, PassportErrorCode.AccessTokenInvalid)
        return {
            module: AppModule,
            imports: [
                ...platformModules(options),
                ...integrationsModules(options, verifyAccessToken),
                ...learningModules(options),
                ...apiModules(),
                ...webhooksModules(),
                ...systemModules(),
            ],
            providers: [
                { provide: APP_FILTER, useClass: ErrorsFilter },
                { provide: APP_GUARD, useClass: RateLimitGuard },
                { provide: APP_GUARD, useClass: OriginGuard },
                { provide: APP_GUARD, useClass: CredentialGuard },
                { provide: APP_GUARD, useClass: AuthGuard },
            ],
        }
    }
}
