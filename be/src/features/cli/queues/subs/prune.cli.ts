import { Optional } from "@nestjs/common"
import { CommandRunner, SubCommand } from "nest-commander"
import { JobPruneService } from "@modules/platform/jobs"

@SubCommand({
    name: "prune",
    description: "Prune expired finished jobs, outbox rows, and settled effects",
})
/** `cli queues prune`: delegates retention pruning to `JobPruneService.prune`. */
export class QueuesPruneCli extends CommandRunner {
    constructor(@Optional() private readonly jobPrune?: JobPruneService) {
        super()
    }

    /** Prunes expired finished jobs, outbox rows, and settled effects in bounded batches. */
    async run(): Promise<void> {
        if (this.jobPrune === undefined) throw new Error("CORE_DB_URL is required for `queues prune`")
        await this.jobPrune.prune()
    }
}
