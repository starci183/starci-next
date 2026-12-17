import { Module } from "@nestjs/common"
import { RelayFeedApiModule } from "../../relay-feed.module"
import { CourseLabSourceController } from "./course-lab-source.controller"
import { HarnessPackController } from "./harness-pack.controller"
import { LessonSourceController } from "./lesson-source.controller"
import { ConfigurableModuleClass } from "./relay-feed-http.module-definition"

@Module({
    imports: [RelayFeedApiModule.register({})],
    controllers: [LessonSourceController, CourseLabSourceController, HarnessPackController],
})
/** The HTTP transport of the relay feed, served by the core app: the signed lesson source download (a byte transfer). */
export class RelayFeedHttpModule extends ConfigurableModuleClass {}
