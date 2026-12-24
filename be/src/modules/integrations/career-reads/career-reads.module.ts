import { Module, type DynamicModule } from "@nestjs/common"
import { CareerReadsClient } from "./career-reads.client"
import { CAREER_READS_GATEWAY } from "./career-reads.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./career-reads.module-definition"

@Module({})
/** The synchronous reads another app makes of career-api, the service that holds projects and experience. */
export class CareerReadsModule extends ConfigurableModuleClass {
    /** Registers the client over the declared address. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                CareerReadsClient,
                { provide: CAREER_READS_GATEWAY, useExisting: CareerReadsClient },
            ],
            exports: [CAREER_READS_GATEWAY],
        }
    }
}
