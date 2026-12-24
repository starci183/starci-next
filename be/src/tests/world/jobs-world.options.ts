import type { DynamicModule } from "@nestjs/common"
import { COMMERCE_ENTITY_MANAGER } from "@modules/platform/database"
import { IdsModule } from "@modules/platform/ids"
import { JobsModule } from "@modules/platform/jobs"
import { QueueModule } from "@modules/platform/queue"
import type { AppWiring } from "./test-apps.options"

/** How long a claim of the jobs world lasts: short, so a case can wait for its end. */
export const JOBS_LEASE_MS = 1500

/** The fenced jobs of the commerce database over the run's Redis, composed as commerce-worker composes them. */
export const jobsWorldModule = (w: AppWiring): DynamicModule => {
    const ids = IdsModule.register({})
    return {
        ...JobsModule.register({
            requestsOnly: false,
            schema: "commerce_jobs",
            connection: COMMERCE_ENTITY_MANAGER,
            workerId: "jobs-world",
            leaseMs: JOBS_LEASE_MS,
            build: "jobs-world",
        }),
        imports: [
            ids,
            {
                ...QueueModule.register({
                    outboxOnly: false,
                    schema: "commerce_jobs",
                    connections: [COMMERCE_ENTITY_MANAGER],
                    schedulers: [],
                    redisHost: w.redis.host,
                    redisPort: w.redis.port,
                    redisDb: w.redis.db,
                    prefix: "jobs-world",
                    relayIntervalMs: 100,
                    relayBatch: 10,
                    concurrency: 1,
                }),
                imports: [ids],
            },
        ],
    }
}
