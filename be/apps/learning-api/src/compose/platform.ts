import type { DynamicModule } from "@nestjs/common"
import { AppBusModule, BUS_ERROR_KINDS } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { CONFIG_ERROR_KINDS } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { CORE_ENTITY_MANAGER, DATABASE_ERROR_KINDS, DatabaseModule } from "@modules/platform/database"
import { CORE_ENTITIES } from "@modules/platform/database/entities"
import { ERRORS_MESSAGES, ErrorsModule } from "@modules/platform/errors"
import { HTTP_ERROR_KINDS, HTTP_MESSAGES, HttpModule } from "@modules/platform/http"
import { HTTP_SECURITY_ERROR_KINDS, HTTP_SECURITY_MESSAGES, HttpSecurityModule } from "@modules/platform/http-security"
import { I18nModule } from "@modules/platform/i18n"
import { IDEMPOTENCY_ERROR_KINDS, IDEMPOTENCY_MESSAGES } from "@modules/platform/idempotency"
import { IdsModule } from "@modules/platform/ids"
import { INBOX_ERROR_KINDS, INBOX_MESSAGES } from "@modules/platform/inbox"
import { LoggingModule } from "@modules/platform/logging"
import { QUEUE_ERROR_KINDS, QUEUE_MESSAGES, QueueModule } from "@modules/platform/queue"
import { RetryModule } from "@modules/platform/retry"
import type { LearningApiOptions } from "../learning-api.options"
import { integrationsErrorKinds, integrationsMessages } from "./integrations"
import { learningAreaErrorKinds, learningAreaMessages } from "./learning"

/**
 * The platform area of learning-api: every platform capability registered once and app-wide over `CORE_ENTITIES`,
 * outbox-only `QueueModule`, and outbox-only `AppBusModule` on the `core` (`public`) schema.
 */
export const platformModules = (options: LearningApiOptions): Array<DynamicModule> => [
    ClockModule.register({ isGlobal: true }),
    IdsModule.register({ isGlobal: true }),
    RetryModule.register({ isGlobal: true }),
    I18nModule.register({
        isGlobal: true,
        bundles: [
            HTTP_MESSAGES,
            ERRORS_MESSAGES,
            HTTP_SECURITY_MESSAGES,
            INBOX_MESSAGES,
            IDEMPOTENCY_MESSAGES,
            QUEUE_MESSAGES,
            ...learningAreaMessages,
            ...integrationsMessages,
        ],
    }),
    HttpModule.register({ isGlobal: true, ...options.http }),
    ErrorsModule.register({
        isGlobal: true,
        kinds: [
            HTTP_ERROR_KINDS,
            CONFIG_ERROR_KINDS,
            DATABASE_ERROR_KINDS,
            HTTP_SECURITY_ERROR_KINDS,
            INBOX_ERROR_KINDS,
            IDEMPOTENCY_ERROR_KINDS,
            QUEUE_ERROR_KINDS,
            BUS_ERROR_KINDS,
            ...learningAreaErrorKinds,
            ...integrationsErrorKinds,
        ],
    }),
    CqrsModule.register({ isGlobal: true }),
    HttpSecurityModule.register({ isGlobal: true, ...options.httpSecurity, connection: CORE_ENTITY_MANAGER }),
    DatabaseModule.register({
        isGlobal: true,
        connections: [options.database],
        entities: CORE_ENTITIES,
    }),
    QueueModule.register({ isGlobal: true, outboxOnly: true, schema: "core_jobs" }),
    AppBusModule.register({
        isGlobal: true,
        outboxOnly: true,
        schema: "public",
        connection: CORE_ENTITY_MANAGER,
    }),
    LoggingModule.register({ isGlobal: true, ...options.logging }),
]
