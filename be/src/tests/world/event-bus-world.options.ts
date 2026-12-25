import type { ModuleFactory } from "@starci/test-world"
import { AppBusModule } from "@modules/integrations/bus"
import { CqrsModule } from "@modules/platform/cqrs"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"

/** Long enough that the relay never polls by itself: the spec drains the outbox when it wants to. */
const NO_POLL_MS = 3_600_000

/** The command bus and the message bus over the outbox of the primary database, with the in-process transport. */
export const outboxBusModules: ReadonlyArray<ModuleFactory> = [
    () => CqrsModule.register({ isGlobal: true }),
    () =>
        AppBusModule.register({
            isGlobal: true,
            schema: "public",
            connection: CORE_ENTITY_MANAGER,
            pollIntervalMs: NO_POLL_MS,
        }),
]
