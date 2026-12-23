import type { EntityManager } from "typeorm"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { JobPruneService } from "./job-prune.service"
import type { JobsLocation, JobsOptions } from "./jobs.options"
import type { FlowAlerts, JobClaims, JobProcessorRegistry, JobPruneStore } from "./jobs.port"
import type { ParkedJobResumeRequestsService } from "./parked-job-resume-requests.service"

/** Token of the options of the jobs, exported so a spec can provide it. */
export const JOBS_OPTIONS: unique symbol = Symbol("platform.jobs.options")

/** Token of the JobClaims port. */
export const JOB_CLAIMS: unique symbol = Symbol("platform.jobs.claims")

/** Token of the registry a job module registers its processor with. */
export const JOB_PROCESSOR_REGISTRY: unique symbol = Symbol("platform.jobs.processor-registry")

/** Token of the port the one alert of a parked job goes to; the app root binds it. */
export const FLOW_ALERTS: unique symbol = Symbol("platform.jobs.flow-alerts")

/**
 * Token of the job prune service, bound to `JobPruneService` by the module. A token rather than the class keeps this file free of
 * a value import of the service, which itself imports the injectors here.
 */
export const JOB_PRUNE: unique symbol = Symbol("platform.jobs.prune")

/** Token of the parked job resume requests service, bound to `ParkedJobResumeRequestsService` by the module, for the same reason. */
export const PARKED_JOB_RESUME_REQUESTS: unique symbol = Symbol("platform.jobs.parked-resume-requests")

/** Token of the entity managers of the connections that hold the job table, in the order the options name them. */
export const JOBS_MANAGERS: unique symbol = Symbol("platform.jobs.managers")

/** Token of the job tables a prune run cleans, in the order the options name them. */
export const JOB_PRUNE_STORES: unique symbol = Symbol("platform.jobs.prune-stores")

/** Injects the options of the jobs. Parameter type: JobsOptions. */
export const InjectJobsOptions = (): TypedParameterDecorator<JobsOptions> => injector<JobsOptions>(JOBS_OPTIONS)

/** Injects where the job table is, known to both registrations. Parameter type: JobsLocation. */
export const InjectJobsLocation = (): TypedParameterDecorator<JobsLocation> => injector<JobsLocation>(JOBS_OPTIONS)

/** Injects the JobClaims port. Parameter type: JobClaims. */
export const InjectJobClaims = (): TypedParameterDecorator<JobClaims> => injector<JobClaims>(JOB_CLAIMS)

/** Injects the alert port of parked jobs. Parameter type: FlowAlerts. */
export const InjectFlowAlerts = (): TypedParameterDecorator<FlowAlerts> => injector<FlowAlerts>(FLOW_ALERTS)

/** Injects the processor registry. Parameter type: JobProcessorRegistry. */
export const InjectJobProcessorRegistry = (): TypedParameterDecorator<JobProcessorRegistry> =>
    injector<JobProcessorRegistry>(JOB_PROCESSOR_REGISTRY)

/** Injects the entity managers of the connections that hold the job table. Parameter type: ReadonlyArray<EntityManager>. */
export const InjectJobsManagers = (): TypedParameterDecorator<ReadonlyArray<EntityManager>> =>
    injector<ReadonlyArray<EntityManager>>(JOBS_MANAGERS)

/** Injects the job tables a prune run cleans. Parameter type: ReadonlyArray<JobPruneStore>. */
export const InjectJobPruneStores = (): TypedParameterDecorator<ReadonlyArray<JobPruneStore>> =>
    injector<ReadonlyArray<JobPruneStore>>(JOB_PRUNE_STORES)

/** Injects the job prune service. Parameter type: JobPruneService. */
export const InjectJobPruneService = (): TypedParameterDecorator<JobPruneService> =>
    injector<JobPruneService>(JOB_PRUNE)

/** Injects the parked job resume requests service. Parameter type: ParkedJobResumeRequestsService. */
export const InjectParkedJobResumeRequestsService = (): TypedParameterDecorator<ParkedJobResumeRequestsService> =>
    injector<ParkedJobResumeRequestsService>(PARKED_JOB_RESUME_REQUESTS)
