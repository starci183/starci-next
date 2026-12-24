import { CommandRunner, SubCommand } from "nest-commander"
import { RelayRunAnnouncementService } from "@modules/domain/relay"

@SubCommand({
    name: "announce-relay-runs",
    description: "Tell learning again every harness and lesson result paired devices uploaded (safe to run again)",
})
/**
 * `cli career announce-relay-runs`: publishes the /harness and lesson results the relay already holds, so the copies learning reads
 * are filled. It may run again: learning keeps the newest result of each check.
 */
export class AnnounceRelayRunsCli extends CommandRunner {
    constructor(private readonly announcements: RelayRunAnnouncementService) {
        super()
    }

    /** Announces and counts the stored results. */
    async run(): Promise<void> {
        await this.announcements.announceStored()
    }
}
