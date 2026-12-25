import type { DynamicModule } from "@nestjs/common"
import { AppBusModule } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { CONFIG_ERROR_KINDS } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { DATABASE_ERROR_KINDS, DatabaseModule, entityManagerToken } from "@modules/platform/database"
import { CAREER_ENTITIES } from "@modules/platform/database/entities"
import { ERRORS_MESSAGES, ErrorsModule } from "@modules/platform/errors"
import { HTTP_ERROR_KINDS, HTTP_MESSAGES, HttpModule } from "@modules/platform/http"
import { HTTP_SECURITY_ERROR_KINDS, HTTP_SECURITY_MESSAGES, HttpSecurityModule } from "@modules/platform/http-security"
import { I18nModule } from "@modules/platform/i18n"
import { IDEMPOTENCY_ERROR_KINDS, IDEMPOTENCY_MESSAGES } from "@modules/platform/idempotency"
import { IdsModule } from "@modules/platform/ids"
import { INBOX_ERROR_KINDS, INBOX_MESSAGES } from "@modules/platform/inbox"
import { LoggingModule } from "@modules/platform/logging"
import { QueueModule } from "@modules/platform/queue"
import { REALTIME_ERROR_KINDS, RealtimeModule } from "@modules/platform/realtime"
import { RetryModule } from "@modules/platform/retry"
import type { CareerApiOptions } from "../career-api.options"
import { careerAreaErrorKinds, careerAreaMessages } from "./career"
import { integrationsErrorKinds, integrationsMessages } from "./integrations"

/**
 * The platform area of the career-api app: every platform capability registered once and app-wide, over `CAREER_ENTITIES`,
 * the realtime hub for `/socket.io`, and outbox-only queue and bus writers (delivery belongs to `career-worker`).
 */
export const platformModules = (options: CareerApiOptions): Array<DynamicModule> => [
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
            ...careerAreaMessages,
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
            REALTIME_ERROR_KINDS,
            INBOX_ERROR_KINDS,
            IDEMPOTENCY_ERROR_KINDS,
            ...careerAreaErrorKinds,
            ...integrationsErrorKinds,
        ],
    }),
    CqrsModule.register({ isGlobal: true }),
    RealtimeModule.register({ isGlobal: true, ...options.realtime }),
    HttpSecurityModule.register({
        isGlobal: true,
        ...options.httpSecurity,
        connection: entityManagerToken("career"),
    }),
    DatabaseModule.register({
        isGlobal: true,
        connections: [options.database],
        entities: CAREER_ENTITIES,
    }),
    QueueModule.register({ isGlobal: true, outboxOnly: true, schema: "career_jobs" }),
    AppBusModule.register({
        isGlobal: true,
        outboxOnly: true,
        schema: "career",
        connection: entityManagerToken("career"),
    }),
    LoggingModule.register({ isGlobal: true, ...options.logging }),
]
