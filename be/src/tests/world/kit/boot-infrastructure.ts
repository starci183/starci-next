import { getDataSourceToken } from "@nestjs/typeorm"
import type { TestingModuleBuilder } from "@nestjs/testing"
import { DataSource } from "typeorm"
import type { DatabaseConnectionOptions } from "@modules/platform/database"

/**
 * Doubles the infrastructure a boot entry's composition would reach (R448, BE-INJECTION-6): each named connection the root opens is
 * an unopened TypeORM DataSource, so the shared EntityManager of that database still resolves and `starci app check` judges only the
 * wiring, never a database it cannot reach.
 */
export const withDatabaseDoubles = (
    builder: TestingModuleBuilder,
    connections: ReadonlyArray<Pick<DatabaseConnectionOptions, "name">>,
): TestingModuleBuilder =>
    connections.reduce(
        (doubled, { name }) =>
            doubled.overrideProvider(getDataSourceToken(name)).useValue(new DataSource({ type: "postgres", synchronize: false })),
        builder,
    )
