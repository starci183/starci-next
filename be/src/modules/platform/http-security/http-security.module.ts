import { Module, type DynamicModule } from "@nestjs/common"
import { APP_PIPE } from "@nestjs/core"
import type { EntityManager } from "typeorm"
import { RATE_WINDOW_MANAGERS, WEBHOOK_SIGNATURE } from "./http-security.decorators"
import { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN, OPTIONS_TYPE } from "./http-security.module-definition"
import { ReadinessService } from "./readiness.service"
import { RequestValidationService } from "./request-validation.service"
import { WebhookSignatureService } from "./webhook-signature.service"

@Module({})
/** The http-security capability: the options its guards (registered by each api app) read, and the app's own database the rate limit counts in. */
export class HttpSecurityModule extends ConfigurableModuleClass {
    /** Registers the capability once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                { provide: APP_PIPE, useClass: RequestValidationService },
                WebhookSignatureService,
                ReadinessService,
                { provide: WEBHOOK_SIGNATURE, useExisting: WebhookSignatureService },
                {
                    provide: RATE_WINDOW_MANAGERS,
                    useFactory: (manager: EntityManager) => [manager],
                    inject: [options.connection],
                },
            ],
            exports: [MODULE_OPTIONS_TOKEN, WebhookSignatureService, WEBHOOK_SIGNATURE, ReadinessService, RATE_WINDOW_MANAGERS],
        }
    }
}
