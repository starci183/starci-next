import { getMetadataArgsStorage } from "typeorm"
import { ENTITY_CONNECTIONS } from "../../world/entity-connections.options"

describe("the schema of each database connection", () => {
    // The login of a connection has no right on the tables of another schema, so an entity that names one fails at its first query.
    it.each(ENTITY_CONNECTIONS)("holds every entity registered for %s", (schema, entities) => {
        const strays = getMetadataArgsStorage()
            .tables.filter((table) => entities.includes(table.target))
            .filter((table) => table.schema !== undefined && table.schema !== schema)
            .map((table) => `${table.schema}.${table.name}`)
        expect(strays).toEqual([])
    })
})
