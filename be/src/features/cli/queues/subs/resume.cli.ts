import { CommandRunner, Option, SubCommand } from "nest-commander"
import { InjectParkedJobResumeRequestsService, type ParkedJobResumeRequestsService } from "@modules/platform/jobs"

/** Flags of `cli queues resume`. */
export interface QueuesResumeFlags {
    /** Specific parked job id to resume; omit to resume all parked jobs. */
    readonly job?: string | undefined
}

@SubCommand({
    name: "resume",
    description: "Request resume of a parked job or all parked jobs",
})
/** `cli queues resume [--job <id>]`: writes a resume request to the queue outbox via `ParkedJobResumeRequestsService`. */
export class QueuesResumeCli extends CommandRunner {
    constructor(
        @InjectParkedJobResumeRequestsService() private readonly resumeRequests: ParkedJobResumeRequestsService,
    ) {
        super()
    }

    /** `--job <id>`: specific parked job id to resume (omit to resume all parked jobs). */
    @Option({
        flags: "--job <id>",
        description: "Specific parked job id to resume (omit to resume all parked jobs)",
    })
    parseJob(value: string): string {
        return value
    }

    /** Writes a parked job resume request to the queue outbox. */
    async run(_passedParams: Array<string>, flags: QueuesResumeFlags = {}): Promise<void> {
        await this.resumeRequests.request(flags.job)
    }
}
