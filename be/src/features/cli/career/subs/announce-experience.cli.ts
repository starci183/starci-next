import { CommandRunner, SubCommand } from "nest-commander"
import { ExperienceAnnouncementService } from "@modules/domain/career"

@SubCommand({
    name: "announce-experience",
    description:
        "Announce every signed experience item again, so the public CV holds the items signed before it listened",
})
/**
 * `cli career announce-experience`: writes one `career.experience-changed` per verified or revoked item into the career outbox. It
 * may run any number of times: the consumer keeps the highest revision of an item.
 */
export class AnnounceExperienceCli extends CommandRunner {
    constructor(private readonly announcements: ExperienceAnnouncementService) {
        super()
    }

    /** Announces the signed items. */
    async run(): Promise<void> {
        await this.announcements.announceAll()
    }
}
