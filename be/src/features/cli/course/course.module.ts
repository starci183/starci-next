import { Module } from "@nestjs/common"
import { ConfigurableModuleClass } from "./course.module-definition"
import { CourseCli } from "./course.cli"
import { AnnounceCourseLabsCli } from "./subs/announce-labs.cli"

@Module({ providers: [CourseCli, AnnounceCourseLabsCli] })
/** The course group: its command and its sub-command; the work itself is the course capability's announcement service. */
export class CourseCliModule extends ConfigurableModuleClass {}
