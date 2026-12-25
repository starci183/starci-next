import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { callDbFunction } from "@modules/platform/database"
import { InjectIds, type Ids } from "@modules/platform/ids"
import { JobsError, JobsErrorCode } from "./errors/jobs.error"
import { PARKED_JOBS_SWEEP_QUEUE } from "./jobs.contracts"
import { InjectJobsManagers, InjectJobsLocation } from "./jobs.decorators"
import type { JobsLocation } from "./jobs.options"

@Injectable()
/**
 * Asks the running app to resume parked jobs (contexts/code/be/jobs/resume.yaml): one job by id (the owner's "resume now") or every parked job, as one
 * row on the sweep queue written through the queue outbox function, so a process with no Redis (the cli) can ask and the app's workers resume.
 */
export class ParkedJobResumeRequestsService {
    constructor(
        @InjectJobsManagers() private readonly managers: ReadonlyArray<EntityManager>,
        @InjectClock() private readonly clock: Clock,
        @InjectIds() private readonly ids: Ids,
        @InjectJobsLocation() private readonly options: JobsLocation,
    ) {}

    /** Writes the resume of `jobId`, or of every parked job when no id is given, on the sweep queue. */
    async request(jobId?: string): Promise<void> {
        const [manager] = this.managers
        if (manager === undefined) throw new JobsError({ code: JobsErrorCode.ConnectionMissing })
        const trimmed = jobId?.trim()
        const payload = trimmed === undefined || trimmed === "" ? {} : { jobId: trimmed }
        const correlationId = `resume:${this.ids.next()}`
        await manager.transaction(async (tx) => {
            await callDbFunction(tx, `${this.options.schema}.queue_write`, [
                PARKED_JOBS_SWEEP_QUEUE,
                payload,
                this.clock.now(),
                correlationId,
            ])
        })
    }
}
