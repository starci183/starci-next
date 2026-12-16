import type { DynamicModule } from "@nestjs/common"
import { ClockModule } from "@modules/platform/clock"
import { DatabaseModule, CORE_ENTITY_MANAGER, type DatabaseConnectionOptions } from "@modules/platform/database"
import { CORE_ENTITIES } from "@modules/platform/database/entities"
import { HttpModule } from "@modules/platform/http"
import { IdsModule } from "@modules/platform/ids"
import { InboxModule } from "@modules/platform/inbox"
import { JobsModule } from "@modules/platform/jobs"
import { LoggingModule } from "@modules/platform/logging"
import { QueueModule } from "@modules/platform/queue"
import { RetryModule } from "@modules/platform/retry"
import type { CliAppOptions } from "../cli.options"

/** The clock, ids, logger, selected database connections, outbox-only queues and requests-only jobs shared by CLI commands. */
export const platformModules = (options: CliAppOptions): Array<DynamicModule> => {
    const connections = [
        options.databases.identity,
        options.databases.commerce,
        options.databases.core,
        options.databases.career,
    ].filter((connection): connection is DatabaseConnectionOptions => connection !== undefined)

    return [
        ClockModule.register({ isGlobal: true }),
        IdsModule.register({ isGlobal: true }),
        LoggingModule.register({ isGlobal: true }),
        RetryModule.register({ isGlobal: true }),
        HttpModule.register({ isGlobal: true }),
        ...(connections.length === 0
            ? []
            : [
                  DatabaseModule.register({
                      isGlobal: true,
                      connections,
                      entities: CORE_ENTITIES,
                  }),
              ]),
        ...(options.databases.core === undefined
            ? []
            : [
                  // The inbox the harness CI service dedupes deliveries with: the cli composes the same HarnessModule as the API.
                  InboxModule.register({ isGlobal: true, connection: CORE_ENTITY_MANAGER }),
                  // Outbox-only queue writer and requests-only jobs capability for `cli queues prune` and `cli queues resume`.
                  QueueModule.register({ isGlobal: true, outboxOnly: true }),
                  JobsModule.register({ isGlobal: true, connection: CORE_ENTITY_MANAGER, requestsOnly: true }),
              ]),
    ]
}
