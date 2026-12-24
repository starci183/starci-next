import { Module, type DynamicModule } from "@nestjs/common"
import { PROGRESS_ENTITLEMENTS } from "./progress-entitlements.port"
import { ProgressHarnessClient } from "./progress-harness.client"
import { PROGRESS_HARNESS } from "./progress-harness.port"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./progress.module-definition"
import { ProgressService } from "./progress.service"

@Module({})
/** The progress capability: one read model of how far a learner has come, built from the other capabilities and storing nothing. */
export class ProgressModule extends ConfigurableModuleClass {
    /** Registers the progress service over the harness capability and the entitlement class the app names. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                options.entitlement,
                { provide: PROGRESS_ENTITLEMENTS, useExisting: options.entitlement },
                ProgressHarnessClient,
                { provide: PROGRESS_HARNESS, useExisting: ProgressHarnessClient },
                ProgressService,
            ],
            exports: [ProgressService],
        }
    }
}
