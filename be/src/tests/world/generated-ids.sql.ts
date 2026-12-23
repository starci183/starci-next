import { getMetadataArgsStorage, type EntityManager } from "typeorm"
import {
    CAREER_ENTITIES,
    COMMERCE_ENTITIES,
    CORE_ENTITIES,
    IDENTITY_ENTITIES,
} from "@modules/platform/database/entities"

type EntityList = typeof CORE_ENTITIES

/** The schema of each context whose ids the database makes. */
export type IdSchema = "identity" | "commerce" | "public" | "career"

/** The entities registered for the schema of each context. */
const ENTITIES: Readonly<Record<IdSchema, EntityList>> = {
    identity: IDENTITY_ENTITIES,
    commerce: COMMERCE_ENTITIES,
    public: CORE_ENTITIES,
    career: CAREER_ENTITIES,
}

/** Ids the code makes itself before the insert (`IdGenerator`), so nothing has to come back from the database. */
const MADE_BY_THE_CODE: ReadonlySet<string> = new Set([
    "identity_email_tokens.id",
    "identity_refresh_tokens.id",
    "identity_sessions.id",
])

interface GeneratedColumn {
    readonly column_id: string
}

const GENERATED_IDS = `SELECT table_name || '.' || column_name AS column_id FROM information_schema.columns
WHERE table_schema = $1 AND data_type = 'uuid' AND column_default LIKE '%gen_random_uuid()'`

/** What the migrated database makes in one schema, and which of it a saved entity never gets back. */
export interface GeneratedIds {
    readonly generated: ReadonlyArray<string>
    readonly unreturned: ReadonlyArray<string>
}

const unreturnedOf = (entity: EntityList[number], generated: ReadonlySet<string>): Array<string> => {
    const storage = getMetadataArgsStorage()
    const table = storage.tables.find((held) => held.target === entity)?.name ?? ""
    const returned = new Set(
        storage.generations.filter((held) => held.target === entity).map((held) => held.propertyName),
    )
    return storage.columns
        .filter((column) => column.target === entity && !returned.has(column.propertyName))
        .filter((column) => column.options.default === undefined)
        .map((column) => `${table}.${column.options.name ?? column.propertyName}`)
        .filter((id) => generated.has(id) && !MADE_BY_THE_CODE.has(id))
}

/** Reads the uuid columns a schema fills by itself and compares them with what the entities of the schema declare. */
export const generatedIdsOf = async (manager: EntityManager | undefined, schema: IdSchema): Promise<GeneratedIds> => {
    const rows = (await manager?.query<Array<GeneratedColumn>>(GENERATED_IDS, [schema])) ?? []
    const generated = new Set(rows.map((row) => row.column_id))
    return {
        generated: [...generated],
        unreturned: ENTITIES[schema].flatMap((entity) => unreturnedOf(entity, generated)),
    }
}
