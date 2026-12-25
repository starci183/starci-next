import type { DynamicModule } from "@nestjs/common"
import { AppBusModule } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { CONFIG_ERROR_KINDS } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { DATABASE_ERROR_KINDS, DatabaseModule, entityManagerToken } from "@modules/platform/database"
import { IDENTITY_ENTITIES } from "@modules/platform/database/entities"
import { ERRORS_MESSAGES, ErrorsModule } from "@modules/platform/errors"
import { HTTP_ERROR_KINDS, HTTP_MESSAGES, HttpModule } from "@modules/platform/http"
import { HTTP_SECURITY_ERROR_KINDS, HTTP_SECURITY_MESSAGES, HttpSecurityModule } from "@modules/platform/http-security"
import { I18nModule } from "@modules/platform/i18n"
import { IDEMPOTENCY_ERROR_KINDS, IDEMPOTENCY_MESSAGES } from "@modules/platform/idempotency"
import { IdsModule } from "@modules/platform/ids"
import { LoggingModule } from "@modules/platform/logging"
import { RetryModule } from "@modules/platform/retry"
import type { IdentityApiOptions } from "../identity-api.options"
import { identityAreaErrorKinds, identityAreaMessages } from "./identity"
import { integrationsErrorKinds, integrationsMessages } from "./integrations"

/**
 * The platform area of identity-api: every platform capability registered once and app-wide over IDENTITY_ENTITIES and
 * the identity-schema outbox-only AppBus.
 */
export const platformModules = (options: IdentityApiOptions): Array<DynamicModule> => [
    ClockModule.register({ isGlobal: true }),
    IdsModule.register({ isGlobal: true }),
    RetryModule.register({ isGlobal: true }),
    I18nModule.register({
        isGlobal: true,
        bundles: [
            HTTP_MESSAGES,
            ERRORS_MESSAGES,
            HTTP_SECURITY_MESSAGES,
            IDEMPOTENCY_MESSAGES,
            ...identityAreaMessages,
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
            IDEMPOTENCY_ERROR_KINDS,
            ...identityAreaErrorKinds,
            ...integrationsErrorKinds,
        ],
    }),
    CqrsModule.register({ isGlobal: true }),
    HttpSecurityModule.register({
        isGlobal: true,
        ...options.httpSecurity,
        connection: entityManagerToken("identity"),
    }),
    DatabaseModule.register({
        isGlobal: true,
        connections: [options.database],
        entities: IDENTITY_ENTITIES,
    }),
    AppBusModule.register({
        isGlobal: true,
        outboxOnly: true,
        schema: "identity",
        connection: entityManagerToken("identity"),
    }),
    LoggingModule.register({ isGlobal: true, ...options.logging }),
]
