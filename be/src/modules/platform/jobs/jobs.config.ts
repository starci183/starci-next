import type { EnvSource } from "@modules/platform/config"
import type { JobsOptions } from "./jobs.options"

/** What the app reads for the jobs from its environment: the tunables; the connection and the alerts port are the app root's choice. */
export type JobsConfig = Pick<JobsOptions, "workerId" | "leaseMs" | "build">

/** Reads the jobs options: tunables with literal defaults, and the build the image stamps (`APP_BUILD_VERSION`). */
export const parseJobsConfig = (env: EnvSource): JobsConfig => ({
    workerId: env.optional("JOBS_WORKER_ID") ?? "worker",
    leaseMs: env.duration("JOBS_LEASE", 60000),
    build: env.optional("APP_BUILD_VERSION") ?? "unversioned",
})
