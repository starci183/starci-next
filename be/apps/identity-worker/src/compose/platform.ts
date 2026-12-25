import type { DynamicModule } from "@nestjs/common"
import { AppBusModule } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { CONFIG_ERROR_KINDS } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { DATABASE_ERROR_KINDS, DatabaseModule, entityManagerToken } from "@modules/platform/database"
import { IDENTITY_ENTITIES } from "@modules/platform/database/entities"
import { ERRORS_MESSAGES, ErrorsModule } from "@modules/platform/errors"
import { I18nModule } from "@modules/platform/i18n"
import { IdsModule } from "@modules/platform/ids"
import { LoggingModule } from "@modules/platform/logging"
import { RetryModule } from "@modules/platform/retry"
import type { IdentityWorkerOptions } from "../identity-worker.options"

/** The platform area of identity-worker: IDENTITY_ENTITIES and the NATS bus that relays the identity outbox (`outboxOnly: false`); no queue, no jobs. */
export const platformModules = (options: IdentityWorkerOptions): Array<DynamicModule> => [
    ClockModule.register({ isGlobal: true }),
    IdsModule.register({ isGlobal: true }),
    RetryModule.register({ isGlobal: true }),
    I18nModule.register({ isGlobal: true, bundles: [ERRORS_MESSAGES] }),
    ErrorsModule.register({ isGlobal: true, kinds: [CONFIG_ERROR_KINDS, DATABASE_ERROR_KINDS] }),
    CqrsModule.register({ isGlobal: true }),
    DatabaseModule.register({ isGlobal: true, connections: [options.database], entities: IDENTITY_ENTITIES }),
    AppBusModule.register({
        isGlobal: true,
        outboxOnly: false,
        schema: "identity",
        connection: entityManagerToken("identity"),
        ...options.bus,
    }),
    LoggingModule.register({ isGlobal: true, ...options.logging }),
]
