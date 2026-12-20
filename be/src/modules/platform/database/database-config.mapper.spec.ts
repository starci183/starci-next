import { Test } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { parseCliDatabaseSelection } from "./database-config.mapper"

const MAPPER = Symbol("DATABASE_CONFIG_MAPPER")

/** The boot failure of a required key, which the config capability names in its params. */
const KEY_MISSING = "CONFIG_KEY_MISSING"

const DB_URL = "postgresql://app_be@127.0.0.1:5432/postgres"

const IDENTITY = { IDENTITY_DB_URL: DB_URL, IDENTITY_DB_SCHEMA: "identity" }

/** The three databases the modules of the cli read. */
const REQUIRED = {
    COMMERCE_DB_URL: DB_URL,
    COMMERCE_DB_SCHEMA: "commerce",
    CORE_DB_URL: DB_URL,
    CORE_DB_SCHEMA: "public",
    CAREER_DB_URL: DB_URL,
    CAREER_DB_SCHEMA: "career",
}

/** What a call threw, or undefined when it returned. */
const thrown = (call: () => unknown): unknown => {
    try {
        call()
    } catch (error: unknown) {
        return error
    }
    return undefined
}

/** The mapper under test, resolved through a testing module. */
const mapper = async (): Promise<typeof parseCliDatabaseSelection> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: MAPPER, useValue: parseCliDatabaseSelection }],
    }).compile()
    return moduleRef.get<typeof parseCliDatabaseSelection>(MAPPER)
}

describe("parseCliDatabaseSelection refusals", () => {
    it.each(["COMMERCE_DB_URL", "CORE_DB_URL", "CAREER_DB_URL"])(
        "refuses without %s and names the key, since a module the cli registers reads that database",
        async (key) => {
            const parse = await mapper()
            const values: Record<string, string | undefined> = { ...IDENTITY, ...REQUIRED, [key]: undefined }

            expect(thrown(() => parse(new EnvSource(values)))).toMatchObject({
                code: KEY_MISSING,
                params: { key },
            })
        },
    )

    it.each(["COMMERCE_DB_URL", "CORE_DB_URL", "CAREER_DB_URL"])(
        "refuses an empty %s the same way as a missing one",
        async (key) => {
            const parse = await mapper()

            expect(thrown(() => parse(new EnvSource({ ...REQUIRED, [key]: "" })))).toMatchObject({
                code: KEY_MISSING,
                params: { key },
            })
        },
    )
})

describe("parseCliDatabaseSelection connections", () => {
    it("opens commerce, core and career without identity, which no module of the cli reads", async () => {
        const parse = await mapper()

        const selection = parse(new EnvSource(REQUIRED))

        expect(selection.identity).toBeUndefined()
        expect(selection.commerce).toMatchObject({ name: "commerce", schema: "commerce" })
        expect(selection.core).toMatchObject({ name: "core", schema: "public", poolMax: 20, acquireTimeoutMs: 10_000 })
        expect(selection.core.url.reveal()).toBe(DB_URL)
        expect(selection.career).toMatchObject({ name: "career", schema: "career" })
        expect(selection.connections.map((connection) => connection.name)).toEqual(["commerce", "core", "career"])
    })

    it("opens a declared identity database first, in registration order", async () => {
        const parse = await mapper()

        const selection = parse(new EnvSource({ ...IDENTITY, ...REQUIRED }))

        expect(selection.identity).toMatchObject({ name: "identity", schema: "identity" })
        expect(selection.connections.map((connection) => connection.name)).toEqual([
            "identity",
            "commerce",
            "core",
            "career",
        ])
    })
})
