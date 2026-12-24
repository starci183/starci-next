import { CommandRunner, SubCommand } from "nest-commander"
import { CourseLabAnnouncementService } from "@modules/domain/course"

@SubCommand({
    name: "announce-labs",
    description:
        "Announce every live lab that is new, changed or withdrawn since it was last announced (safe to run again)",
})
/**
 * `cli course announce-labs`: tells the other services which labs are live. Every import does the same by itself; the command is for the
 * labs that were imported before announcements existed.
 */
export class AnnounceCourseLabsCli extends CommandRunner {
    constructor(private readonly labs: CourseLabAnnouncementService) {
        super()
    }

    /** Announces the news and records how much there was. */
    async run(): Promise<void> {
        await this.labs.announceAll()
    }
}
