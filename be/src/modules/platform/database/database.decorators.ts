import type { DatabaseName } from "./database.type"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { EntityManager } from "typeorm"
import type { DatabaseProbeService } from "./database-probe.service"

/** Token of the shared EntityManager of the `core` database; the database module provides it for the connection it opens. */
export const CORE_ENTITY_MANAGER: unique symbol = Symbol("platform.database.entity-manager.core")

/** Each connection and each injection site share the same token. */
const ENTITY_MANAGER_TOKENS: Readonly<Record<DatabaseName, typeof CORE_ENTITY_MANAGER>> = { core: CORE_ENTITY_MANAGER }

/** Provider token of the named database. */
export const entityManagerToken = (name: DatabaseName): typeof CORE_ENTITY_MANAGER => ENTITY_MANAGER_TOKENS[name]

/** Injects the shared EntityManager of the named database. */
export const InjectEntityManagerOf = (name: DatabaseName): TypedParameterDecorator<EntityManager> =>
    injector<EntityManager>(entityManagerToken(name))

/** The required core database connectivity probe provided by the database capability. */
export const DATABASE_PROBE: unique symbol = Symbol("platform.database.probe")

/** Injects the core database connectivity probe. Parameter type: DatabaseProbeService. */
export const InjectDatabaseProbe = (): TypedParameterDecorator<DatabaseProbeService> =>
    injector<DatabaseProbeService>(DATABASE_PROBE)
