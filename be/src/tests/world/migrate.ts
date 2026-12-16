import { existsSync, readdirSync, readFileSync } from "node:fs"
import { resolve } from "node:path"

interface PgClient {
    connect(): Promise<void>
    query(text: string): Promise<unknown>
    end(): Promise<void>
}
const { Client } = require("pg") as { Client: new (config: { connectionString: string }) => PgClient }

/** What the world hands the migrate step: the run's database. */
export interface MigrateOptions {
    readonly url: string
}

/** The repository root: this file is `be/src/tests/world/migrate.ts`. */
const ROOT = resolve(__dirname, "../../../..")

/** The four database migration directories applied in dependency order. */
const MIGRATION_GROUPS = ["identity", "commerce", "core", "career"] as const

const sqlFilesIn = (directory: string): Array<string> =>
    existsSync(directory)
        ? readdirSync(directory)
              .filter((name) => name.endsWith(".sql"))
              .sort()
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
        for (const file of files) await client.query(readFileSync(file, "utf8"))
    } finally {
        await client.end()
    }
}
