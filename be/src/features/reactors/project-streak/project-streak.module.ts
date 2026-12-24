import { Module } from "@nestjs/common"
import { CountProjectRunHandler } from "./application/count-project-run.handler"
import { ConfigurableModuleClass } from "./project-streak.module-definition"

@Module({
    providers: [CountProjectRunHandler],
})
/** Application module of the project-streak reactor feature. */
export class ProjectStreakModule extends ConfigurableModuleClass {}
