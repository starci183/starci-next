import { Module, type DynamicModule } from "@nestjs/common"
import { harnessDirectory } from "./harness-directory.client"
import { HARNESS_CI_ATTESTATION } from "./harness-ci-attestation.port"
import { HarnessCiService } from "./harness-ci.service"
import { HarnessGithubAttestationClient } from "./harness-github-attestation.client"
import { HarnessImportService } from "./harness-import.service"
import { HarnessProofRecordService } from "./harness-proof-record.service"
import { HarnessProofService } from "./harness-proof.service"
import { HarnessProvedAnnouncementService } from "./harness-proved-announcement.service"
import { HarnessReadService } from "./harness-read.service"
import { HARNESS_RELAY_RESULTS } from "./harness-relay.port"
import { HarnessViewerService } from "./harness-viewer.service"
import { HARNESS_SOURCE } from "./harness-source.port"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./harness.module-definition"

@Module({})
/** The harness capability (the standalone /harness area): its content, the learner reads, the build proof and the project binding. */
export class HarnessModule extends ConfigurableModuleClass {
    /** Registers the import, the reads and the proof, and binds the relayed results the app names. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                options.relay,
                { provide: HARNESS_RELAY_RESULTS, useExisting: options.relay },
                HarnessImportService,
                HarnessReadService,
                HarnessViewerService,
                HarnessProofService,
                HarnessGithubAttestationClient,
                { provide: HARNESS_CI_ATTESTATION, useExisting: HarnessGithubAttestationClient },
                HarnessProvedAnnouncementService,
                HarnessProofRecordService,
                HarnessCiService,
                { provide: HARNESS_SOURCE, useValue: harnessDirectory },
            ],
            exports: [
                HARNESS_RELAY_RESULTS,
                HarnessImportService,
                HarnessReadService,
                HarnessViewerService,
                HarnessProofService,
                HarnessProvedAnnouncementService,
                HarnessCiService,
            ],
        }
    }
}
