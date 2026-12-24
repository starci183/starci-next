import { Module } from "@nestjs/common"
import { HarnessCli } from "./harness.cli"
import { ConfigurableModuleClass } from "./harness.module-definition"
import { AnnounceProvedCli } from "./subs/announce-proved.cli"

@Module({ providers: [HarnessCli, AnnounceProvedCli] })
/** The harness group: its command and its sub-command; the work itself is the harness capability's service. */
export class HarnessCliModule extends ConfigurableModuleClass {}
