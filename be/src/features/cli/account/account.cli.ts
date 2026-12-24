import { Command, CommandRunner } from "nest-commander"
import { AnnounceDisabledAccountsCli } from "./subs/announce-disabled.cli"

@Command({
    name: "account",
    description: "The standing of the accounts",
    subCommands: [AnnounceDisabledAccountsCli],
})
/** `cli account`: the account group; its command is the sub-command (`cli account announce-disabled`). */
export class AccountCli extends CommandRunner {
    /** Without a sub-command the group shows its help. */
    run(): Promise<void> {
        return this.command.help()
    }
}
