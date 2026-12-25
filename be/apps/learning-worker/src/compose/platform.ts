import type { DynamicModule } from "@nestjs/common"
import { AppBusModule, BUS_ERROR_KINDS } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { CONFIG_ERROR_KINDS } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { CORE_ENTITY_MANAGER, DATABASE_ERROR_KINDS, DatabaseModule } from "@modules/platform/database"
import { CORE_ENTITIES } from "@modules/platform/database/entities"
import { ERRORS_MESSAGES, ErrorsModule } from "@modules/platform/errors"
import { HTTP_ERROR_KINDS, HTTP_MESSAGES, HttpModule } from "@modules/platform/http"
import { I18nModule } from "@modules/platform/i18n"
import { IDEMPOTENCY_ERROR_KINDS, IDEMPOTENCY_MESSAGES } from "@modules/platform/idempotency"
import { IdsModule } from "@modules/platform/ids"
import { INBOX_ERROR_KINDS, INBOX_MESSAGES } from "@modules/platform/inbox"
import { JOBS_ERROR_KINDS, JOBS_MESSAGES, JobsModule } from "@modules/platform/jobs"
import { LoggingModule } from "@modules/platform/logging"
import { QUEUE_ERROR_KINDS, QUEUE_MESSAGES, QueueModule } from "@modules/platform/queue"
import { RetryModule } from "@modules/platform/retry"
import type { LearningWorkerOptions } from "../learning-worker.options"
import { learningAreaErrorKinds, learningAreaMessages } from "./learning"

/**
 * The platform area of learning-worker: DB `core` over `CORE_ENTITIES`, active queue relay/workers (`outboxOnly: false`),
 * active durable job runner (`requestsOnly: false`), and NATS-backed application bus (`outboxOnly: false`).
 */
export const platformModules = (options: LearningWorkerOptions): Array<DynamicModule> => [
    ClockModule.register({ isGlobal: true }),
    IdsModule.register({ isGlobal: true }),
    RetryModule.register({ isGlobal: true }),
    I18nModule.register({
        isGlobal: true,
        bundles: [
            HTTP_MESSAGES,
            ERRORS_MESSAGES,
            INBOX_MESSAGES,
            IDEMPOTENCY_MESSAGES,
            QUEUE_MESSAGES,
            JOBS_MESSAGES,
            ...learningAreaMessages,
        ],
    }),
    HttpModule.register({ isGlobal: true, ...options.http }),
    ErrorsModule.register({
        isGlobal: true,
        kinds: [
            HTTP_ERROR_KINDS,
            CONFIG_ERROR_KINDS,
            DATABASE_ERROR_KINDS,
            INBOX_ERROR_KINDS,
            IDEMPOTENCY_ERROR_KINDS,
            QUEUE_ERROR_KINDS,
            JOBS_ERROR_KINDS,
            BUS_ERROR_KINDS,
            ...learningAreaErrorKinds,
        ],
    }),
    CqrsModule.register({ isGlobal: true }),
    DatabaseModule.register({
        isGlobal: true,
        connections: [options.database],
        entities: CORE_ENTITIES,
    }),
    QueueModule.register({
        isGlobal: true,
        outboxOnly: false,
        ...options.queue,
        schema: "core_jobs",
        connections: [CORE_ENTITY_MANAGER],
        schedulers: [],
    }),
    JobsModule.register({
        isGlobal: true,
        requestsOnly: false,
        ...options.jobs,
        schema: "core_jobs",
        connection: CORE_ENTITY_MANAGER,
    }),
    AppBusModule.register({
        isGlobal: true,
        outboxOnly: false,
        schema: "public",
        connection: CORE_ENTITY_MANAGER,
        ...options.bus,
    }),
    LoggingModule.register({ isGlobal: true, ...options.logging }),
]
