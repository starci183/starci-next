import { existsSync, readdirSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Client } from "pg"
import { eachInOrder } from "@modules/platform/primitives"
import worldSql from "../fixtures/world-sql/world-sql.json"

/** What the world hands the migrate step: the run's database. */
export interface MigrateOptions {
    readonly url: string
}

/** The repository root: this file is `be/src/tests/world/migrate.client.ts`. */
const ROOT = resolve(__dirname, "../../../..")

/** The four database migration directories applied in dependency order. */
const MIGRATION_GROUPS = ["identity", "commerce", "core", "career"] as const

const sqlFilesIn = (directory: string): Array<string> =>
    existsSync(directory)
        ? readdirSync(directory)
              .filter((name) => name.endsWith(".sql"))
              .sort((left, right) => left.localeCompare(right))
              .map((name) => resolve(directory, name))
        : []

/** The migrate step of the world: the bootstrap and every migration of `db/migrations/{identity,commerce,core,career}`, in file order, over the run's database. */
export const bootstrap = async (options: MigrateOptions): Promise<void> => {
    const migrationsRoot = resolve(ROOT, "db/migrations")
    const files = [
        resolve(ROOT, "db/bootstrap.sql"),
        ...sqlFilesIn(migrationsRoot),
        ...MIGRATION_GROUPS.flatMap((group) => sqlFilesIn(resolve(migrationsRoot, group))),
    ]
    const client = new Client({ connectionString: options.url })
    await client.connect()
    try {
        // The test cluster needs non-login grant targets before the baseline migrations.
        await client.query(worldSql["scoped-roles.sql"])
        await eachInOrder(files, async (file) => {
            await client.query(readFileSync(file, "utf8"))
        })
    } finally {
        await client.end()
    }
}
