import { TestWorldError, TestWorldErrorCode } from "@starci/test-world"
import { SystemClockService } from "@modules/platform/clock"
import {
    FencedProcessor,
    JOB_CLAIMS,
    JobRunnerService,
    type ClaimedJob,
    type JobClaims,
} from "@modules/platform/jobs"
import type { QueueDelivery, QueueHandling } from "@modules/platform/queue"
import { readJob, type StoredJob } from "./jobs.sql"
import { JOBS_LEASE_MS } from "./jobs-world.options"
import type { useTestWorld } from "./use-test-world"

const QUEUE = "spec.fenced"

/** How long after its lease a claim has surely ended. */
const LEASE_MARGIN_MS = 200

/** What a processor does with a claimed job. */
type Work = (job: ClaimedJob) => Promise<void>

/** A processor that does what a case tells it and remembers every claim it was given. */
export class SpecProcessor extends FencedProcessor {
    readonly queue: string = QUEUE
    readonly claimed: Array<ClaimedJob> = []

    constructor(private readonly work: Work = () => Promise.resolve()) {
        super()
    }

    /** Remembers the claim and does the work of the case. */
    async process(job: ClaimedJob): Promise<void> {
        this.claimed.push(job)
        await this.work(job)
    }
}

/** A processor whose work ends only when the case lets it. */
export interface GatedProcessor {
    /** The processor. */
    readonly processor: SpecProcessor
    /** Lets its work end. */
    readonly release: () => void
}

/** Builds a processor that hangs in the middle of its job until it is released, as one whose process stopped does. */
export const gatedProcessor = (): GatedProcessor => {
    const opened: Array<() => void> = []
    const gate = new Promise<void>((resolve) => {
        opened.push(resolve)
    })
    return {
        processor: new SpecProcessor(() => gate),
        release: () => {
            opened.forEach((open) => {
                open()
            })
        },
    }
}

/** Work that fails: a transient failure is worth another attempt, a failure of the code is not. */
export const failure = (failureClass: "transient" | "code"): Promise<never> => {
    const cause = new TestWorldError({
        code: TestWorldErrorCode.InfrastructureFailed,
        params: { detail: `a ${failureClass} failure of the case` },
    })
    Object.defineProperty(cause, "failureClass", { value: failureClass })
    return Promise.reject(cause)
}

/** Waits the given time. */
export const pause = (ms: number): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, ms)
    })

/** Waits until a claim taken before the call has ended. */
export const leaseEnd = (): Promise<void> => pause(JOBS_LEASE_MS + LEASE_MARGIN_MS)

/** Waits for the instant. */
export const until = (instant: Date): Promise<void> =>
    pause(Math.max(0, instant.getTime() - new SystemClockService().now().getTime()))

/** The real runner and the job rows of a booted jobs world. */
export const fencedJobsOf = (world: ReturnType<typeof useTestWorld>) => ({
    /** Hands one delivery of the job `key` to the runner. */
    deliver: (processor: SpecProcessor, key: string, attempt = 1): Promise<QueueHandling> =>
        world.resolve(JobRunnerService).run(processor, {
            id: key,
            queue: QUEUE,
            correlationId: `request-${key}`,
            payload: { case: key },
            attempt,
        } satisfies QueueDelivery),
    /** The one door to the job row. */
    claims: (): JobClaims => world.resolve<JobClaims>(JOB_CLAIMS),
    /** The job row as the database holds it. */
    stored: (key: string): Promise<StoredJob | null> => readJob(world.db.primary, key),
})
