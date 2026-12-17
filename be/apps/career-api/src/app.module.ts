import { Module, type DynamicModule } from "@nestjs/common"
import { APP_FILTER, APP_GUARD } from "@nestjs/core"
import { AuthGuard, CredentialGuard } from "@modules/domain/identity"
import { ErrorsFilter } from "@modules/platform/errors"
import { OriginGuard, RateLimitGuard } from "@modules/platform/http-security"
import { platformModules } from "./compose/platform"
import { integrationsModules } from "./compose/integrations"
import { careerModules } from "./compose/career"
import { apiModules } from "./compose/api"
import { realtimeModules } from "./compose/realtime"
import { systemModules } from "./compose/system"
import { webhooksModules } from "./compose/webhooks"
import type { CareerApiOptions } from "./career-api.options"

@Module({})
/** Composition root of the career-api app: spreads `compose/` groups and installs the four guards in fixed order. */
export class AppModule {
    /** Builds the module from options parsed once at boot; nothing here reads the environment. */
    static register(options: CareerApiOptions): DynamicModule {
        return {
            module: AppModule,
            imports: [
                ...platformModules(options),
                ...integrationsModules(options),
                ...careerModules(options),
                ...systemModules(),
                ...apiModules(),
                ...webhooksModules(),
                ...realtimeModules(),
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
