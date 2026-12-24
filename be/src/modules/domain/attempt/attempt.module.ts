import { Module, type DynamicModule, type Provider } from "@nestjs/common"
import { ATTEMPT_COACH } from "./attempt-coach.port"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./attempt.module-definition"
import { AttemptCompletionService } from "./attempt-completion.service"
import { AttemptFairUseService } from "./attempt-fair-use.service"
import { AttemptGuestService } from "./attempt-guest.service"
import { AttemptMarkService } from "./attempt-mark.service"
import { AttemptOpenerService } from "./attempt-opener.service"
import { AttemptProgressService } from "./attempt-progress.service"
import { AttemptProofAnnouncementService } from "./attempt-proof-announcement.service"
import { AttemptProofService } from "./attempt-proof.service"
import { AttemptReadService } from "./attempt-read.service"
import { ATTEMPT_RELAY_RUNS } from "./attempt-relay.port"
import { AttemptService } from "./attempt.service"
import { AttemptSimulationService } from "./attempt-simulation.service"
import { UnconfiguredCoachClient } from "./unconfigured-coach.client"

@Module({})
/** The lesson attempts capability: stored answers, grading, outcome levels and progress. */
export class AttemptModule extends ConfigurableModuleClass {
    /** Registers the attempt services, binds the relayed lesson runs the app names, and the coach it names or the one that grades nothing. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const coachClass = options.coach ?? UnconfiguredCoachClient
        const coach: Provider = { provide: ATTEMPT_COACH, useExisting: coachClass }
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                coachClass,
                coach,
                options.relayRuns,
                { provide: ATTEMPT_RELAY_RUNS, useExisting: options.relayRuns },
                AttemptService,
                AttemptCompletionService,
                AttemptReadService,
                AttemptFairUseService,
                AttemptProofService,
                AttemptProofAnnouncementService,
                AttemptSimulationService,
                AttemptOpenerService,
                AttemptMarkService,
                AttemptGuestService,
                AttemptProgressService,
            ],
            exports: [
                AttemptGuestService,
                AttemptOpenerService,
                AttemptMarkService,
                AttemptProgressService,
                AttemptService,
                AttemptReadService,
                AttemptFairUseService,
                AttemptProofService,
                AttemptProofAnnouncementService,
                AttemptSimulationService,
            ],
        }
    }
}
