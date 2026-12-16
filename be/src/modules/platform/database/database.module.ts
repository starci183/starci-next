import { Module, type DynamicModule, type Provider } from "@nestjs/common"
import { TypeOrmModule, getDataSourceToken } from "@nestjs/typeorm"
import type { DataSource } from "typeorm"
import { guardPool } from "./pool-guard.policy"
import type { DatabaseProbeService } from "./database-probe.service"
import { DATABASE_OPTIONS } from "./database.port"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./database.module-definition"
import { DatabaseError, DatabaseErrorCode } from "./errors/database.error"
import { isDatabaseName, type DatabaseName } from "./database.type"
import {
    CAREER_ENTITY_MANAGER,
    COMMERCE_ENTITY_MANAGER,
    CORE_ENTITY_MANAGER,
    DATABASE_PROBE,
    IDENTITY_ENTITY_MANAGER,
} from "./database.decorators"

/** The `schema` option of a connection, left out when the connection names none. */
const schemaOption = (schema: string | undefined): Partial<Record<"schema", string>> =>
    schema === undefined ? {} : { schema }

/** The pool: at most 20 connections, and a caller that waits more than 10 s for one fails (retryable) instead of waiting for ever. */
const DEFAULT_POOL_MAX = 20
const DEFAULT_ACQUIRE_TIMEOUT_MS = 10_000

const CONNECT_RETRY = { retryAttempts: 10, retryDelay: 3000 } as const

interface ManagerProviderEntry {
    readonly token: symbol
    readonly provider: Provider
}

const extractEntityManager = (source: DataSource) => {
    const master: unknown = Reflect.get(source.driver, "master")
    guardPool(master)
    return source.manager
}

const buildProbe = (source: DataSource): Pick<DatabaseProbeService, "probe"> => ({
    probe: async () => {
        await source.manager.transaction(() => Promise.resolve(undefined))
    },
})

const managerProviderFor = (name: DatabaseName): ManagerProviderEntry => {
    const inject = [getDataSourceToken(name)]
    switch (name) {
        case "identity":
            return {
                token: IDENTITY_ENTITY_MANAGER,
                provider: { provide: IDENTITY_ENTITY_MANAGER, inject, useFactory: extractEntityManager },
            }
        case "commerce":
            return {
                token: COMMERCE_ENTITY_MANAGER,
                provider: { provide: COMMERCE_ENTITY_MANAGER, inject, useFactory: extractEntityManager },
            }
        case "core":
            return {
                token: CORE_ENTITY_MANAGER,
                provider: { provide: CORE_ENTITY_MANAGER, inject, useFactory: extractEntityManager },
            }
        case "career":
            return {
                token: CAREER_ENTITY_MANAGER,
                provider: { provide: CAREER_ENTITY_MANAGER, inject, useFactory: extractEntityManager },
            }
    }
}

@Module({})
/** Opens each named PostgreSQL connection with the entities the composition root hands it, and exposes its shared EntityManager; no migrations. */
export class DatabaseModule extends ConfigurableModuleClass {
    /** Registers the capability once per app with the connections it opens. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const declaredNames: Array<DatabaseName> = []
        const managers = options.connections.map((connection) => {
            if (!isDatabaseName(connection.name)) {
                throw new DatabaseError({
                    code: DatabaseErrorCode.ConnectionUndeclared,
                    params: { name: connection.name },
                })
            }
            declaredNames.push(connection.name)
            return managerProviderFor(connection.name)
        })
        const primaryName = declaredNames[0]
        const probes: Array<Provider> =
            primaryName !== undefined
                ? [
                      {
                          provide: DATABASE_PROBE,
                          inject: [getDataSourceToken(primaryName)],
                          useFactory: buildProbe,
                      },
                  ]
                : []
        const entitiesByName = new Map(
            (options.entitiesByConnection ?? []).map((entry) => [entry.name, entry.entities]),
        )
        return {
            ...base,
            imports: [
                ...(base.imports ?? []),
                ...options.connections.map((connection) =>
                    TypeOrmModule.forRootAsync({
                        name: connection.name,
                        useFactory: () => ({
                            type: "postgres",
                            url: connection.url.reveal(),
                            ...schemaOption(connection.schema),
                            extra: {
                                max: connection.poolMax ?? DEFAULT_POOL_MAX,
                                connectionTimeoutMillis: connection.acquireTimeoutMs ?? DEFAULT_ACQUIRE_TIMEOUT_MS,
                            },
                            entities: [...(entitiesByName.get(connection.name) ?? options.entities ?? [])],
                            synchronize: false,
                            ...CONNECT_RETRY,
                        }),
                    }),
                ),
            ],
            providers: [...(base.providers ?? []), ...managers.map((m) => m.provider), ...probes],
            exports: [
                DATABASE_OPTIONS,
                ...(primaryName !== undefined ? [DATABASE_PROBE] : []),
                ...managers.map((manager) => manager.token),
            ],
        }
    }
}
