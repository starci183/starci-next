import { Module } from "@nestjs/common"
import { RelayFeedApiModule } from "../../relay-feed.module"
import { CourseLabSourceController } from "./course-lab-source.controller"
import { HarnessPackController } from "./harness-pack.controller"
import { LessonSourceController } from "./lesson-source.controller"
import { ProjectKitController } from "./project-kit.controller"
import { ConfigurableModuleClass } from "./relay-feed-http.module-definition"

@Module({
    imports: [RelayFeedApiModule.register({})],
    controllers: [LessonSourceController, CourseLabSourceController, HarnessPackController, ProjectKitController],
})
/** The HTTP transport of the relay feed, served by the core app: the signed lesson source download (a byte transfer) and the starter kit of a project. */
export class RelayFeedHttpModule extends ConfigurableModuleClass {}
