import { Module } from "@nestjs/common"
import { ConfigurableModuleClass } from "./lesson.module-definition"
import { LessonCli } from "./lesson.cli"
import { AnnounceLessonCatalogCli } from "./subs/announce-catalog.cli"
import { AnnounceLessonProgressCli } from "./subs/announce-progress.cli"
import { ImportLessonsCli } from "./subs/import.cli"

@Module({ providers: [LessonCli, ImportLessonsCli, AnnounceLessonCatalogCli, AnnounceLessonProgressCli] })
/** The lesson group: its command and its sub-commands; the import itself is the lesson capability's service. */
export class LessonCliModule extends ConfigurableModuleClass {}
