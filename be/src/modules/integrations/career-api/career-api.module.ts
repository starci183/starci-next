import { Module, type DynamicModule } from "@nestjs/common"
import { CareerApiClient } from "./career-api.client"
import { CAREER_API_GATEWAY } from "./career-api.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./career-api.module-definition"

@Module({})
/** The synchronous reads another app makes of career-api, the service that holds the paired devices, the projects and the experience. */
export class CareerApiGatewayModule extends ConfigurableModuleClass {
    /** Registers the client over the declared address. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                CareerApiClient,
                { provide: CAREER_API_GATEWAY, useExisting: CareerApiClient },
            ],
            exports: [CAREER_API_GATEWAY],
        }
    }
}
