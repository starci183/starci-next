import { Module, type DynamicModule } from "@nestjs/common"
import { LearningApiClient } from "./learning-api.client"
import { LEARNING_API_GATEWAY } from "./learning-api.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./learning-api.module-definition"

@Module({})
/** The synchronous reads another app makes of learning-api, the service that holds the learner's progress. */
export class LearningApiGatewayModule extends ConfigurableModuleClass {
    /** Registers the client over the declared address. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                LearningApiClient,
                { provide: LEARNING_API_GATEWAY, useExisting: LearningApiClient },
            ],
            exports: [LEARNING_API_GATEWAY],
        }
    }
}
