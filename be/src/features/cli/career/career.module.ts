import { Module } from "@nestjs/common"
import { CareerCli } from "./career.cli"
import { ConfigurableModuleClass } from "./career.module-definition"
import { AnnounceExperienceCli } from "./subs/announce-experience.cli"
import { EscalateExperienceCli } from "./subs/escalate.cli"
import { RegradeEssentialsCli } from "./subs/regrade-essentials.cli"
import { SeedExperienceCli } from "./subs/seed.cli"

@Module({
    providers: [CareerCli, SeedExperienceCli, EscalateExperienceCli, AnnounceExperienceCli, RegradeEssentialsCli],
})
/** The career group: its command and its sub-commands; the work itself is the career capability's services. */
export class CareerCliModule extends ConfigurableModuleClass {}
