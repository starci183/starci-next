import { Module, type DynamicModule } from "@nestjs/common"
import { RELAY_DISABLED_ACCOUNTS } from "./relay-disabled-accounts.port"
import { RELAY_ENTITLEMENT } from "./relay-entitlement.port"
import { RELAY_HARNESS_READER } from "./relay-harness.port"
import { RELAY_LAB_CASES } from "./relay-lab-cases.port"
import { RELAY_LAB_CONTRACT } from "./relay-lab-contract.port"
import { RELAY_LESSON_CONTENT } from "./relay-lesson.port"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./relay.module-definition"
import { RelayDeviceService } from "./relay-device.service"
import { RelayFeedService } from "./relay-feed.service"
import { RelayCredentialAdapter } from "./relay-credential.adapter"
import { RelayProjectService } from "./relay-project.service"
import { RelayLessonService } from "./relay-lesson.service"
import { RelayHarnessService } from "./relay-harness.service"
import { RelayLabCasesService } from "./relay-lab-cases.service"
import { RelayLabService } from "./relay-lab.service"
import { RelayUploadService } from "./relay-upload.service"

@Module({})
/**
 * The relay capability: device pairing, the device list and revoke, device-token authentication, the project practice
 * port, the lesson scenario runs, the lab of a lesson on the learner's machine (its contract port, state, doors and grading) and the device feed (signed manifests pushed through the realtime hub and the uploads it acknowledges). The app
 * that composes it also composes the realtime hub.
 */
export class RelayModule extends ConfigurableModuleClass {
    /**
     * Registers the device service, the credential port, the project port and the feed, and binds the entitlement, harness reader,
     * lesson content and lab classes the app names (each reads the app's own database).
     */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                options.entitlement,
                { provide: RELAY_ENTITLEMENT, useExisting: options.entitlement },
                { provide: RELAY_DISABLED_ACCOUNTS, useExisting: options.disabledAccounts },
                options.harness,
                { provide: RELAY_HARNESS_READER, useExisting: options.harness },
                options.lessons,
                { provide: RELAY_LESSON_CONTENT, useExisting: options.lessons },
                options.labs,
                { provide: RELAY_LAB_CONTRACT, useExisting: options.labs },
                { provide: RELAY_LAB_CASES, useClass: RelayLabCasesService },
                RelayLabService,
                RelayDeviceService,
                RelayCredentialAdapter,
                RelayProjectService,
                RelayFeedService,
                RelayLessonService,
                RelayHarnessService,
                RelayUploadService,
            ],
            exports: [
                RelayLabService,
                RelayDeviceService,
                RelayCredentialAdapter,
                RelayProjectService,
                RelayFeedService,
                RelayLessonService,
                RelayHarnessService,
                RelayUploadService,
            ],
        }
    }
}
