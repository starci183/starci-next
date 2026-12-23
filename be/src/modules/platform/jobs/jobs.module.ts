import { Module, type DynamicModule } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import {
    FLOW_ALERTS,
    JOB_CLAIMS,
    JOB_PROCESSOR_REGISTRY,
    JOB_PRUNE,
    JOB_PRUNE_STORES,
    JOBS_MANAGERS,
    PARKED_JOB_RESUME_REQUESTS,
} from "./jobs.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./jobs.module-definition"
import { JobClaimService } from "./job-claim.service"
import { JobPruneService } from "./job-prune.service"
import { JobRunnerService } from "./job-runner.service"
import { LoggedFlowAlerts } from "./logged-flow-alerts.adapter"
import { ParkedJobResumeRequestsService } from "./parked-job-resume-requests.service"
import { ParkedJobResumerService } from "./parked-job-resumer.service"
import { ParkedJobsSweepProcessor } from "./parked-jobs-sweep.processor"

@Module({})
/**
 * The fenced jobs of a service: the claim service that owns the job row, the prune service that enforces retention,
 * and the runner that subscribes processors to their queues. Needs the queue capability registered in the same app.
 */
export class JobsModule extends ConfigurableModuleClass {
    /** Registers the capability once per app that runs jobs, or (`requestsOnly`) only claims, pruning and resume requests without workers. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const managers = {
            provide: JOBS_MANAGERS,
            useFactory: (manager: EntityManager) => [manager],
            inject: [options.connection],
        }
        const stores = (options.requestsOnly === true ? options.pruneStores : undefined) ?? [options]
        const pruneStores = {
            provide: JOB_PRUNE_STORES,
            useFactory: (...storeManagers: Array<EntityManager>) =>
                storeManagers.map((manager, index) => ({ manager, schema: stores[index]?.schema ?? options.schema })),
            inject: stores.map((store) => store.connection),
        }
        if (options.requestsOnly === true) {
            return {
                ...base,
                providers: [
                    ...(base.providers ?? []),
                    managers,
                    pruneStores,
                    JobClaimService,
                    JobPruneService,
                    ParkedJobResumeRequestsService,
                    { provide: JOB_CLAIMS, useExisting: JobClaimService },
                    { provide: JOB_PRUNE, useExisting: JobPruneService },
                    { provide: PARKED_JOB_RESUME_REQUESTS, useExisting: ParkedJobResumeRequestsService },
                ],
                exports: [JOB_CLAIMS, JOB_PRUNE, PARKED_JOB_RESUME_REQUESTS, JobPruneService, ParkedJobResumeRequestsService],
            }
        }
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                managers,
                pruneStores,
                JobClaimService,
                JobPruneService,
                JobRunnerService,
                LoggedFlowAlerts,
                ParkedJobResumerService,
                ParkedJobResumeRequestsService,
                ParkedJobsSweepProcessor,
                { provide: JOB_CLAIMS, useExisting: JobClaimService },
                { provide: JOB_PRUNE, useExisting: JobPruneService },
                { provide: PARKED_JOB_RESUME_REQUESTS, useExisting: ParkedJobResumeRequestsService },
                { provide: JOB_PROCESSOR_REGISTRY, useExisting: JobRunnerService },
                { provide: FLOW_ALERTS, useExisting: options.alerts ?? LoggedFlowAlerts },
            ],
            exports: [
                JOB_CLAIMS,
                JOB_PROCESSOR_REGISTRY,
                JOB_PRUNE,
                PARKED_JOB_RESUME_REQUESTS,
                JobPruneService,
                ParkedJobResumerService,
                ParkedJobResumeRequestsService,
            ],
        }
    }
}
