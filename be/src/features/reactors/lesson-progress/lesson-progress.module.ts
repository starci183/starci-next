import { Module } from "@nestjs/common"
import { RecomputeLessonProgressHandler } from "./application/recompute-lesson-progress.handler"
import { ConfigurableModuleClass } from "./lesson-progress.module-definition"

@Module({ providers: [RecomputeLessonProgressHandler] })
/** Application module of the lesson-progress reactor feature. */
export class LessonProgressModule extends ConfigurableModuleClass {}
