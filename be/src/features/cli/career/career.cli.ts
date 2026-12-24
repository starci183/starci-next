import { Command, CommandRunner } from "nest-commander"
import { AnnounceExperienceCli } from "./subs/announce-experience.cli"
import { AnnounceRelayRunsCli } from "./subs/announce-relay-runs.cli"
import { EscalateExperienceCli } from "./subs/escalate.cli"
import { RegradeEssentialsCli } from "./subs/regrade-essentials.cli"
import { SeedExperienceCli } from "./subs/seed.cli"

@Command({
    name: "career",
    description: "The experience items and their review",
    subCommands: [
        SeedExperienceCli,
        EscalateExperienceCli,
        AnnounceRelayRunsCli,
        AnnounceExperienceCli,
        RegradeEssentialsCli,
    ],
})
/** `cli career`: the career group; its commands are the sub-commands (`cli career seed`, `cli career escalate`, `cli career announce-relay-runs`,
 * `cli career announce-experience`, `cli career regrade-essentials`). */
export class CareerCli extends CommandRunner {
    /** Without a sub-command the group shows its help. */
    run(): Promise<void> {
        return this.command.help()
    }
}
