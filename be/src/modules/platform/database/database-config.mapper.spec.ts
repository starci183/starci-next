import { Test } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { parseCoreDatabaseSelection } from "./database-config.mapper"

const MAPPER = Symbol("DATABASE_CONFIG_MAPPER")

/** The boot failure of a required key, which the config capability names in its params. */
const KEY_MISSING = "CONFIG_KEY_MISSING"

const DB_URL = "postgresql://app_be@127.0.0.1:5432/postgres"

const CORE = { CORE_DB_URL: DB_URL, CORE_DB_SCHEMA: "public" }

const OTHERS = {
    IDENTITY_DB_URL: DB_URL,
    IDENTITY_DB_SCHEMA: "identity",
    COMMERCE_DB_URL: DB_URL,
    COMMERCE_DB_SCHEMA: "commerce",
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
const mapper = async (): Promise<typeof parseCoreDatabaseSelection> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: MAPPER, useValue: parseCoreDatabaseSelection }],
    }).compile()
    return moduleRef.get<typeof parseCoreDatabaseSelection>(MAPPER)
}

describe("parseCoreDatabaseSelection refusals", () => {
    it("refuses without CORE_DB_URL and names the key, since the inbox and the jobs run on the core database", async () => {
        const parse = await mapper()

        expect(thrown(() => parse(new EnvSource({ ...OTHERS, CORE_DB_SCHEMA: "public" })))).toMatchObject({
            code: KEY_MISSING,
            params: { key: "CORE_DB_URL" },
        })
    })

    it("refuses an empty CORE_DB_URL the same way as a missing one", async () => {
        const parse = await mapper()

        expect(thrown(() => parse(new EnvSource({ ...OTHERS, ...CORE, CORE_DB_URL: "" })))).toMatchObject({
            code: KEY_MISSING,
            params: { key: "CORE_DB_URL" },
        })
    })
})

describe("parseCoreDatabaseSelection connections", () => {
    it("opens the core database alone when no other database is declared", async () => {
        const parse = await mapper()

        const selection = parse(new EnvSource(CORE))

        expect(selection.core).toMatchObject({ name: "core", schema: "public" })
        expect(selection.core.url.reveal()).toBe(DB_URL)
        expect(selection.core).toMatchObject({ poolMax: 20, acquireTimeoutMs: 10_000 })
        expect(selection.identity).toBeUndefined()
        expect(selection.commerce).toBeUndefined()
        expect(selection.career).toBeUndefined()
        expect(selection.connections.map((connection) => connection.name)).toEqual(["core"])
    })

    it("opens every declared database in registration order", async () => {
        const parse = await mapper()

        const selection = parse(new EnvSource({ ...OTHERS, ...CORE }))

        expect(selection.connections.map((connection) => connection.name)).toEqual([
            "identity",
            "commerce",
            "core",
            "career",
        ])
        expect(selection.identity).toMatchObject({ name: "identity", schema: "identity" })
        expect(selection.career).toMatchObject({ name: "career", schema: "career" })
    })
})
