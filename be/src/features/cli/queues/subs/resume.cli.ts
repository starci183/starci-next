import { Optional } from "@nestjs/common"
import { CommandRunner, Option, SubCommand } from "nest-commander"
import { ParkedJobResumeRequestsService } from "@modules/platform/jobs"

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
    constructor(@Optional() private readonly resumeRequests?: ParkedJobResumeRequestsService) {
        super()
    }

    /** `--job <id>`: specific parked job id to resume (omit to resume all parked jobs). */
    @Option({
        flags: "--job <id>",
        description: "Specific parked job id to resume (omit to resume all parked jobs)",
    })
    parseJob(value: string): string {
        return value.trim()
    }

    /** Writes a parked job resume request to the queue outbox. */
    async run(_passedParams: Array<string>, flags: QueuesResumeFlags = {}): Promise<void> {
        if (this.resumeRequests === undefined) throw new Error("CORE_DB_URL is required for `queues resume`")
        await this.resumeRequests.request(flags.job)
    }
}
