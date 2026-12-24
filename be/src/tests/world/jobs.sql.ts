import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"

const JOB_BY_KEY = sql`SELECT status, fencing_token::int AS token, current_step AS step, failure_class AS "failureClass"
FROM commerce_jobs.jobs WHERE job_key = $1`

/** What the store holds of one job. */
export interface StoredJob {
    readonly status: string
    readonly token: number
    readonly step: string | null
    readonly failureClass: string | null
}

/** Reads the job row of a delivery key, as the database holds it. */
export const readJob = async (manager: EntityManager | undefined, jobKey: string): Promise<StoredJob | null> =>
    (await manager?.query<Array<StoredJob>>(JOB_BY_KEY, [jobKey]))?.[0] ?? null
