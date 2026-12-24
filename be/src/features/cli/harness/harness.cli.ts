import { Command, CommandRunner } from "nest-commander"
import { AnnounceProvedCli } from "./subs/announce-proved.cli"

@Command({
    name: "harness",
    description: "The proof of the harness builds",
    subCommands: [AnnounceProvedCli],
})
/** `cli harness`: the harness group; its command is the sub-command (`cli harness announce-proved`). */
export class HarnessCli extends CommandRunner {
    /** Without a sub-command the group shows its help. */
    run(): Promise<void> {
        return this.command.help()
    }
}
