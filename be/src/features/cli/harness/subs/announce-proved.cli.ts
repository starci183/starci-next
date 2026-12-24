import { CommandRunner, SubCommand } from "nest-commander"
import { HarnessProvedAnnouncementService } from "@modules/domain/harness"

@SubCommand({
    name: "announce-proved",
    description: "Tell career again every harness build learners have proved (safe to run again)",
})
/**
 * `cli harness announce-proved`: publishes every build proved by the attested CI runs already stored, so career makes the CV items
 * that were never made. It may run again: career changes nothing for a proof it already knows.
 */
export class AnnounceProvedCli extends CommandRunner {
    constructor(private readonly announcements: HarnessProvedAnnouncementService) {
        super()
    }

    /** Announces and counts the stored proof. */
    async run(): Promise<void> {
        await this.announcements.announceStored()
    }
}
