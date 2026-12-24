import { Module, type DynamicModule } from "@nestjs/common"
import { IdentityApiClient } from "./identity-api.client"
import { IDENTITY_API_GATEWAY } from "./identity-api.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./identity-api.module-definition"

@Module({})
/** The synchronous reads another app makes of identity-api, the service that holds the accounts. */
export class IdentityApiGatewayModule extends ConfigurableModuleClass {
    /** Registers the client over the declared address. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                IdentityApiClient,
                { provide: IDENTITY_API_GATEWAY, useExisting: IdentityApiClient },
            ],
            exports: [IDENTITY_API_GATEWAY],
        }
    }
}
