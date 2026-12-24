import { Command, CommandRunner } from "nest-commander"
import { AnnounceLessonCatalogCli } from "./subs/announce-catalog.cli"
import { AnnounceLessonProgressCli } from "./subs/announce-progress.cli"
import { ImportLessonsCli } from "./subs/import.cli"

@Command({
    name: "lessons",
    description: "The Lessons content",
    subCommands: [ImportLessonsCli, AnnounceLessonCatalogCli, AnnounceLessonProgressCli],
})
/** `cli lessons`: the lesson group; its commands are the sub-commands (`cli lessons import`, `cli lessons announce-catalog`,
 * `cli lessons announce-progress`). */
export class LessonCli extends CommandRunner {
    /** Without a sub-command the group shows its help. */
    run(): Promise<void> {
        return this.command.help()
    }
}
