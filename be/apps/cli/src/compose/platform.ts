import type { DynamicModule } from "@nestjs/common"
import { AppBusModule } from "@modules/integrations/bus"
import { ClockModule } from "@modules/platform/clock"
import { DatabaseModule, CORE_ENTITY_MANAGER, entityManagerToken } from "@modules/platform/database"
import {
    CAREER_ENTITIES,
    COMMERCE_ENTITIES,
    CORE_ENTITIES,
    IDENTITY_ENTITIES,
} from "@modules/platform/database/entities"
import { HttpModule } from "@modules/platform/http"
import { IdsModule } from "@modules/platform/ids"
import { InboxModule } from "@modules/platform/inbox"
import { JobsModule } from "@modules/platform/jobs"
import { LoggingModule } from "@modules/platform/logging"
import { QueueModule } from "@modules/platform/queue"
import { RetryModule } from "@modules/platform/retry"
import type { CliAppOptions } from "../cli.options"

/** The clock, ids, logger, selected database connections, the outbox-only bus and queues, and requests-only jobs shared by CLI commands. */
export const platformModules = (options: CliAppOptions): Array<DynamicModule> => [
    ClockModule.register({ isGlobal: true }),
    IdsModule.register({ isGlobal: true }),
    LoggingModule.register({ isGlobal: true }),
    RetryModule.register({ isGlobal: true }),
    HttpModule.register({ isGlobal: true }),
    DatabaseModule.register({
        isGlobal: true,
        connections: options.databaseConnections,
        entitiesByConnection: [
            { name: "identity", entities: IDENTITY_ENTITIES },
            { name: "commerce", entities: COMMERCE_ENTITIES },
            { name: "core", entities: CORE_ENTITIES },
            { name: "career", entities: CAREER_ENTITIES },
        ],
    }),
    // The inbox the harness CI service dedupes deliveries with: the cli composes the same HarnessModule as the API.
    InboxModule.register({ isGlobal: true, connection: CORE_ENTITY_MANAGER }),
    // Outbox-only bus writer: an event a command publishes lands in the outbox of the database whose transaction writes it, and
    // that database's worker relays it; core is only the store of a write that names no transaction.
    AppBusModule.register({ isGlobal: true, outboxOnly: true, schema: "public", connection: CORE_ENTITY_MANAGER }),
    // Outbox-only queue writer and requests-only jobs capability for `cli queues prune` and `cli queues resume`.
    QueueModule.register({ isGlobal: true, outboxOnly: true, schema: "core_jobs" }),
    // `cli queues prune` cleans the job table of every worker; a resume request goes to the learning worker's.
    JobsModule.register({
        isGlobal: true,
        requestsOnly: true,
        connection: CORE_ENTITY_MANAGER,
        schema: "core_jobs",
        pruneStores: [
            { connection: CORE_ENTITY_MANAGER, schema: "core_jobs" },
            { connection: entityManagerToken("commerce"), schema: "commerce_jobs" },
            { connection: entityManagerToken("career"), schema: "career_jobs" },
        ],
    }),
]
