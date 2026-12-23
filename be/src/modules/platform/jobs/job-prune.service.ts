import { Injectable } from "@nestjs/common"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { callDbFunction } from "@modules/platform/database"
import { eachInOrder } from "@modules/platform/primitives"
import { databaseRetention } from "@modules/platform/queue"
import { JobsError, JobsErrorCode } from "./errors/jobs.error"
import { InjectJobPruneStores } from "./jobs.decorators"
import type { JobPruneStore } from "./jobs.port"

/** Maximum completed jobs deleted in one database batch. */
export const JOBS_PRUNE_BATCH = 2000

/** Upper bound on batches per job table so a single run always terminates in bounded time. */
const MAX_PRUNE_BATCHES = 100

/** One row returned by `job_prune_by_kind` (bigint arrives as text). */
interface PruneBatchRecord {
    /** Deleted queue outbox rows. */
    readonly queue_rows: string | number
    /** Deleted completed job rows. */
    readonly job_rows: string | number
    /** Deleted effect rows. */
    readonly effect_rows: string | number
}

/** Totals deleted across every bounded batch of a prune run. */
export interface JobPruneResult {
    /** Deleted queue outbox rows. */
    readonly queueRows: number
    /** Deleted completed job rows. */
    readonly jobRows: number
    /** Deleted effect rows. */
    readonly effectRows: number
    /** Number of database batches executed. */
    readonly batches: number
}

@Injectable()
/** Prunes completed jobs and their sent outbox rows of every job table it is given, according to `databaseRetention`, in bounded batches. */
export class JobPruneService {
    constructor(
        @InjectJobPruneStores() private readonly stores: ReadonlyArray<JobPruneStore>,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Runs `job_prune_by_kind` on each job table in bounded batches until a batch deletes fewer than `JOBS_PRUNE_BATCH` jobs or `maxBatches` is reached. */
    async prune(maxBatches: number = MAX_PRUNE_BATCHES): Promise<JobPruneResult> {
        if (this.stores.length === 0) throw new JobsError({ code: JobsErrorCode.ConnectionMissing })
        const now = this.clock.now()
        let totals: JobPruneResult = { queueRows: 0, jobRows: 0, effectRows: 0, batches: 0 }
        await eachInOrder(this.stores, async (store) => {
            totals = await this.pruneNext(store, now, maxBatches, totals)
        })
        return totals
    }

    private async pruneNext(
        store: JobPruneStore,
        now: Date,
        remaining: number,
        totals: JobPruneResult,
    ): Promise<JobPruneResult> {
        if (remaining <= 0) return totals
        const [row] = await callDbFunction<PruneBatchRecord>(store.manager, `${store.schema}.job_prune_by_kind`, [
            now,
            JOBS_PRUNE_BATCH,
            databaseRetention,
        ])
        const removedQueue = Number(row?.queue_rows ?? 0)
        const removedJobs = Number(row?.job_rows ?? 0)
        const removedEffects = Number(row?.effect_rows ?? 0)
        const next: JobPruneResult = {
            queueRows: totals.queueRows + removedQueue,
            jobRows: totals.jobRows + removedJobs,
            effectRows: totals.effectRows + removedEffects,
            batches: totals.batches + 1,
        }
        if (removedJobs < JOBS_PRUNE_BATCH) return next
        return this.pruneNext(store, now, remaining - 1, next)
    }
}
