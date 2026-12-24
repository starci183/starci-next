import { Module } from "@nestjs/common"
import { RecomputeCareerCourseLabHandler } from "./application/recompute-course-lab.handler"
import { ConfigurableModuleClass } from "./career-labs.module-definition"

@Module({ providers: [RecomputeCareerCourseLabHandler] })
/** Application module of the career-labs reactor feature: career's own copy of the labs the relay runs. */
export class CareerLabsModule extends ConfigurableModuleClass {}
