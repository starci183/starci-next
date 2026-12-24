import { CommandRunner, SubCommand } from "nest-commander"
import { AccountDisabledAnnouncementService } from "@modules/domain/account-standing"

@SubCommand({
    name: "announce-disabled",
    description: "Announce every account disabled or enabled again since the last run (safe to run again)",
})
/**
 * `cli account announce-disabled`: tells commerce, learning and career which accounts are disabled. Run it after an account was disabled
 * or enabled in the database; the first run announces every account disabled before. Without `IDENTITY_DB_URL` it is refused.
 */
export class AnnounceDisabledAccountsCli extends CommandRunner {
    constructor(private readonly accounts: AccountDisabledAnnouncementService) {
        super()
    }

    /** Announces the news and records how much there was. */
    async run(): Promise<void> {
        await this.accounts.announceAll()
    }
}
