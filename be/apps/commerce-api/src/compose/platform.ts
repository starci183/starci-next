import type { DynamicModule } from "@nestjs/common"
import { AppBusModule } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { CONFIG_ERROR_KINDS } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { DATABASE_ERROR_KINDS, DatabaseModule, entityManagerToken } from "@modules/platform/database"
import { COMMERCE_ENTITIES } from "@modules/platform/database/entities"
import { ERRORS_MESSAGES, ErrorsModule } from "@modules/platform/errors"
import { HTTP_ERROR_KINDS, HTTP_MESSAGES, HttpModule } from "@modules/platform/http"
import { HTTP_SECURITY_ERROR_KINDS, HTTP_SECURITY_MESSAGES, HttpSecurityModule } from "@modules/platform/http-security"
import { I18nModule } from "@modules/platform/i18n"
import { IDEMPOTENCY_ERROR_KINDS, IDEMPOTENCY_MESSAGES } from "@modules/platform/idempotency"
import { IdsModule } from "@modules/platform/ids"
import { INBOX_ERROR_KINDS, INBOX_MESSAGES } from "@modules/platform/inbox"
import { LoggingModule } from "@modules/platform/logging"
import { QueueModule } from "@modules/platform/queue"
import { RetryModule } from "@modules/platform/retry"
import type { CommerceApiOptions } from "../commerce-api.options"
import { commerceAreaErrorKinds, commerceAreaMessages } from "./commerce"
import { integrationsErrorKinds, integrationsMessages } from "./integrations"

/**
 * The platform area of commerce-api: every platform capability registered once and app-wide over COMMERCE_ENTITIES,
 * outbox-only QueueModule, and outbox-only AppBusModule on the commerce schema.
 */
export const platformModules = (options: CommerceApiOptions): Array<DynamicModule> => [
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
            ...commerceAreaMessages,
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
            ...commerceAreaErrorKinds,
            ...integrationsErrorKinds,
        ],
    }),
    CqrsModule.register({ isGlobal: true }),
    HttpSecurityModule.register({
        isGlobal: true,
        ...options.httpSecurity,
        connection: entityManagerToken("commerce"),
    }),
    DatabaseModule.register({
        isGlobal: true,
        connections: [options.database],
        entities: COMMERCE_ENTITIES,
    }),
    QueueModule.register({ isGlobal: true, outboxOnly: true, schema: "commerce_jobs" }),
    AppBusModule.register({
        isGlobal: true,
        outboxOnly: true,
        schema: "commerce",
        connection: entityManagerToken("commerce"),
    }),
    LoggingModule.register({ isGlobal: true, ...options.logging }),
]
