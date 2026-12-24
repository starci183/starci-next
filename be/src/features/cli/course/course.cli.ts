import { Command, CommandRunner } from "nest-commander"
import { AnnounceCourseLabsCli } from "./subs/announce-labs.cli"

@Command({
    name: "course",
    description: "The courses and their labs",
    subCommands: [AnnounceCourseLabsCli],
})
/** `cli course`: the course group; its command is the sub-command (`cli course announce-labs`). */
export class CourseCli extends CommandRunner {
    /** Without a sub-command the group shows its help. */
    run(): Promise<void> {
        return this.command.help()
    }
}
