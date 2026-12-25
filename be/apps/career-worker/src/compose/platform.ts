import type { DynamicModule } from "@nestjs/common"
import { AppBusModule } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { CONFIG_ERROR_KINDS } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { CAREER_ENTITY_MANAGER, DATABASE_ERROR_KINDS, DatabaseModule } from "@modules/platform/database"
import { CAREER_ENTITIES } from "@modules/platform/database/entities"
import { ERRORS_MESSAGES, ErrorsModule } from "@modules/platform/errors"
import { HTTP_ERROR_KINDS, HTTP_MESSAGES, HttpModule } from "@modules/platform/http"
import { I18nModule } from "@modules/platform/i18n"
import { IDEMPOTENCY_ERROR_KINDS, IDEMPOTENCY_MESSAGES } from "@modules/platform/idempotency"
import { IdsModule } from "@modules/platform/ids"
import { INBOX_ERROR_KINDS, INBOX_MESSAGES, InboxModule } from "@modules/platform/inbox"
import { JobsModule } from "@modules/platform/jobs"
import { LoggingModule } from "@modules/platform/logging"
import { QueueModule } from "@modules/platform/queue"
import { RetryModule } from "@modules/platform/retry"
import type { CareerWorkerOptions } from "../career-worker.options"
import { careerAreaErrorKinds, careerAreaMessages } from "./career"

/**
 * The platform area of career-worker: DB `career` over `CAREER_ENTITIES` (its inbox claims included), active queue relay/workers (`outboxOnly: false`),
 * active durable job runner (`requestsOnly: false`), and NATS-backed application bus (`outboxOnly: false`).
 */
export const platformModules = (options: CareerWorkerOptions): Array<DynamicModule> => [
    ClockModule.register({ isGlobal: true }),
    IdsModule.register({ isGlobal: true }),
    RetryModule.register({ isGlobal: true }),
    I18nModule.register({
        isGlobal: true,
        bundles: [HTTP_MESSAGES, ERRORS_MESSAGES, INBOX_MESSAGES, IDEMPOTENCY_MESSAGES, ...careerAreaMessages],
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
            ...careerAreaErrorKinds,
        ],
    }),
    CqrsModule.register({ isGlobal: true }),
    DatabaseModule.register({
        isGlobal: true,
        connections: [options.database],
        entities: CAREER_ENTITIES,
    }),
    InboxModule.register({ isGlobal: true, connection: CAREER_ENTITY_MANAGER }),
    QueueModule.register({
        isGlobal: true,
        outboxOnly: false,
        ...options.queue,
        schema: "career_jobs",
        connections: [CAREER_ENTITY_MANAGER],
        schedulers: [],
    }),
    JobsModule.register({
        isGlobal: true,
        requestsOnly: false,
        ...options.jobs,
        schema: "career_jobs",
        connection: CAREER_ENTITY_MANAGER,
    }),
    AppBusModule.register({
        isGlobal: true,
        outboxOnly: false,
        schema: "career",
        connection: CAREER_ENTITY_MANAGER,
        ...options.bus,
    }),
    LoggingModule.register({ isGlobal: true, ...options.logging }),
]
