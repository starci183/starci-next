import { readdirSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { buildSchema } from "graphql"

const IDENTITY_SCHEMA = "../../../../contracts/identity-api/schema.graphql"
const DOORS = resolve(__dirname, "../../../features/api/career/transport/graphql")
const textOf = (file: string): string => readFileSync(resolve(DOORS, file), "utf8")

/** The doors whose mapper hands the caller's roles to the domain. */
const signerDoors = readdirSync(DOORS)
    .filter((file) => file.endsWith(".mapper.ts") && textOf(file).includes("identity.roles"))
    .map((file) => file.replace(".mapper.ts", ".resolver.ts"))

describe("The signer doors of career-api", () => {
    it("read the roles from a door the committed identity-api schema serves", () => {
        const schema = buildSchema(readFileSync(resolve(__dirname, IDENTITY_SCHEMA), "utf8"))

        expect(String(schema.getQueryType()?.getFields().viewerRoles?.type)).toBe("[String!]!")
    })

    it("finds the seven signer doors", () => {
        expect(signerDoors).toHaveLength(7)
    })

    it.each(signerDoors)("marks %s, which decides by roles, so the guard reads them", (file) => {
        expect(textOf(file)).toContain("@ReadsAccountRoles()")
    })
})
