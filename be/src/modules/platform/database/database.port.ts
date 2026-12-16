import { getDataSourceToken } from "@nestjs/typeorm"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { DatabaseOptions } from "./database.options"
import { CAREER_CONNECTION, COMMERCE_CONNECTION, CORE_CONNECTION, IDENTITY_CONNECTION } from "./database.type"

/** The identity pool's override token for infrastructure fixtures; TypeORM tokens stay owned by this capability. */
export const IDENTITY_DATA_SOURCE: ReturnType<typeof getDataSourceToken> = getDataSourceToken(IDENTITY_CONNECTION)

/** The commerce pool's override token for infrastructure fixtures; TypeORM tokens stay owned by this capability. */
export const COMMERCE_DATA_SOURCE: ReturnType<typeof getDataSourceToken> = getDataSourceToken(COMMERCE_CONNECTION)

/** The primary core pool's override token for infrastructure fixtures; TypeORM tokens stay owned by this capability. */
export const CORE_DATA_SOURCE: ReturnType<typeof getDataSourceToken> = getDataSourceToken(CORE_CONNECTION)

/** The career pool's override token for infrastructure fixtures; TypeORM tokens stay owned by this capability. */
export const CAREER_DATA_SOURCE: ReturnType<typeof getDataSourceToken> = getDataSourceToken(CAREER_CONNECTION)

/** Token of the options of the database capability. */
export const DATABASE_OPTIONS: unique symbol = Symbol("platform.database.options")

/** Injects the options of the database capability. Parameter type: DatabaseOptions. */
export const InjectDatabaseOptions = (): TypedParameterDecorator<DatabaseOptions> =>
    injector<DatabaseOptions>(DATABASE_OPTIONS)
