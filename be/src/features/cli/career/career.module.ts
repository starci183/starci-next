import { Module } from "@nestjs/common"
import { RelayRunAnnouncementService } from "@modules/domain/relay"
import { CareerCli } from "./career.cli"
import { ConfigurableModuleClass } from "./career.module-definition"
import { AnnounceExperienceCli } from "./subs/announce-experience.cli"
import { AnnounceRelayRunsCli } from "./subs/announce-relay-runs.cli"
import { EscalateExperienceCli } from "./subs/escalate.cli"
import { RegradeEssentialsCli } from "./subs/regrade-essentials.cli"
import { SeedExperienceCli } from "./subs/seed.cli"

// The relay capability needs a realtime hub and a signing key the command line has no use for, so only its announcement is composed.
@Module({
    providers: [
        CareerCli,
        SeedExperienceCli,
        EscalateExperienceCli,
        AnnounceRelayRunsCli,
        AnnounceExperienceCli,
        RegradeEssentialsCli,
        RelayRunAnnouncementService,
    ],
})
/** The career group: its command and its sub-commands; the work itself is the career capability's services. */
export class CareerCliModule extends ConfigurableModuleClass {}
