import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { StoreAdapter } from "@starci/seed"
import type { SeedFollowUp, SeedSet } from "./seed.contracts"

/** Token of the database's store adapter of the data standard (the store `database` of `data.stores`). */
export const DATABASE_STORE: unique symbol = Symbol("integrations.seed.database-store")

/** Injects the database store adapter. Parameter type: StoreAdapter. */
export const InjectDatabaseStore = (): TypedParameterDecorator<StoreAdapter> => injector<StoreAdapter>(DATABASE_STORE)

/** Token of the sets the app composes into the database store, one per record kind a standard may carry. */
export const DATABASE_SEED_SETS: unique symbol = Symbol("integrations.seed.database-sets")

/** Injects the sets of the database store. Parameter type: ReadonlyArray<SeedSet>. */
export const InjectDatabaseSeedSets = (): TypedParameterDecorator<ReadonlyArray<SeedSet>> =>
    injector<ReadonlyArray<SeedSet>>(DATABASE_SEED_SETS)

/** Token of the work the app composes after an import into the database store. */
export const DATABASE_SEED_FOLLOW_UPS: unique symbol = Symbol("integrations.seed.database-follow-ups")

/** Injects the work that follows an import. Parameter type: ReadonlyArray<SeedFollowUp>. */
export const InjectDatabaseSeedFollowUps = (): TypedParameterDecorator<ReadonlyArray<SeedFollowUp>> =>
    injector<ReadonlyArray<SeedFollowUp>>(DATABASE_SEED_FOLLOW_UPS)
