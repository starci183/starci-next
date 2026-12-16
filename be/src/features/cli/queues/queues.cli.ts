import { Command, CommandRunner } from "nest-commander"
import { QueuesPruneCli } from "./subs/prune.cli"
import { QueuesResumeCli } from "./subs/resume.cli"

@Command({
    name: "queues",
    description: "Queue and job maintenance commands",
    subCommands: [QueuesPruneCli, QueuesResumeCli],
})
/** `cli queues`: groups queue and retention maintenance sub-commands (`cli queues prune`, `cli queues resume`). */
export class QueuesCli extends CommandRunner {
    /** Shows command help when invoked without a sub-command. */
    run(): Promise<void> {
        return this.command.help()
    }
}
