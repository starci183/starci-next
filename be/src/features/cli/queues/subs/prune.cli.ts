import { CommandRunner, SubCommand } from "nest-commander"
import { InjectJobPruneService, type JobPruneService } from "@modules/platform/jobs"

@SubCommand({
    name: "prune",
    description: "Prune expired finished jobs, outbox rows, and settled effects",
})
/** `cli queues prune`: delegates retention pruning to `JobPruneService.prune`. */
export class QueuesPruneCli extends CommandRunner {
    constructor(@InjectJobPruneService() private readonly jobPrune: JobPruneService) {
        super()
    }

    /** Prunes expired finished jobs, outbox rows, and settled effects in bounded batches. */
    async run(): Promise<void> {
        await this.jobPrune.prune()
    }
}
