import { Module } from "@nestjs/common"
import { RecordProvedHarnessBuildHandler } from "./application/record-proved-harness-build.handler"
import { ConfigurableModuleClass } from "./harness-experience.module-definition"

@Module({
    providers: [RecordProvedHarnessBuildHandler],
})
/** Application module of the harness-experience reactor feature. */
export class HarnessExperienceModule extends ConfigurableModuleClass {}
