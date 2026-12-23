import { generatedIdsOf, type IdSchema } from "../../world/generated-ids.sql"
import { useTestWorld } from "../../world/use-test-world"

const SCHEMAS: ReadonlyArray<IdSchema> = ["identity", "commerce", "public", "career"]

/**
 * Generated ids (integration): every uuid the real migrated database makes for a column comes back into the entity that was
 * saved. An undeclared one leaves the id undefined, and the checkout or the submission that needs it fails.
 */
describe("ids the database makes (integration)", () => {
    const world = useTestWorld({ modules: [] })

    it.each(SCHEMAS)("reads every id the %s schema makes back into the saved entity", async (schema) => {
        const ids = await generatedIdsOf(world.db.primary, schema)

        expect(ids.generated).not.toEqual([])
        expect(ids.unreturned).toEqual([])
    })
})
