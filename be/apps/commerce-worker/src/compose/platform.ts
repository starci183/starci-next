import type { DynamicModule } from "@nestjs/common"
import { AppBusModule } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { CONFIG_ERROR_KINDS } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { DATABASE_ERROR_KINDS, DatabaseModule, entityManagerToken } from "@modules/platform/database"
import { COMMERCE_ENTITIES } from "@modules/platform/database/entities"
import { ERRORS_MESSAGES, ErrorsModule } from "@modules/platform/errors"
import { HTTP_ERROR_KINDS, HTTP_MESSAGES, HttpModule } from "@modules/platform/http"
import { I18nModule } from "@modules/platform/i18n"
import { IDEMPOTENCY_ERROR_KINDS, IDEMPOTENCY_MESSAGES } from "@modules/platform/idempotency"
import { IdsModule } from "@modules/platform/ids"
import { INBOX_ERROR_KINDS, INBOX_MESSAGES, InboxModule } from "@modules/platform/inbox"
import { JOBS_ERROR_KINDS, JOBS_MESSAGES, JobsModule } from "@modules/platform/jobs"
import { LoggingModule } from "@modules/platform/logging"
import { QUEUE_ERROR_KINDS, QUEUE_MESSAGES, QueueModule } from "@modules/platform/queue"
import { RetryModule } from "@modules/platform/retry"
import type { CommerceWorkerOptions } from "../commerce-worker.options"
import { commerceAreaErrorKinds, commerceAreaMessages } from "./commerce"

/**
 * The platform area of commerce-worker: runs QueueModule (outboxOnly: false), JobsModule (requestsOnly: false),
 * and AppBusModule (outboxOnly: false, NATS adapter) for the commerce outbox relay over COMMERCE_ENTITIES.
 */
export const platformModules = (options: CommerceWorkerOptions): Array<DynamicModule> => [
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
            ...commerceAreaMessages,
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
            ...commerceAreaErrorKinds,
        ],
    }),
    CqrsModule.register({ isGlobal: true }),
    DatabaseModule.register({
        isGlobal: true,
        connections: [options.database],
        entities: COMMERCE_ENTITIES,
    }),
    InboxModule.register({ isGlobal: true, connection: entityManagerToken("commerce") }),
    QueueModule.register({
        isGlobal: true,
        outboxOnly: false,
        ...options.queue,
        schema: "commerce_jobs",
        connections: [entityManagerToken("commerce")],
        schedulers: [],
    }),
    JobsModule.register({
        isGlobal: true,
        requestsOnly: false,
        ...options.jobs,
        schema: "commerce_jobs",
        connection: entityManagerToken("commerce"),
    }),
    AppBusModule.register({
        isGlobal: true,
        outboxOnly: false,
        schema: "commerce",
        connection: entityManagerToken("commerce"),
        ...options.bus,
    }),
    LoggingModule.register({ isGlobal: true, ...options.logging }),
]
