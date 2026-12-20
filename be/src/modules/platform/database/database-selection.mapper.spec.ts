import { Test } from "@nestjs/testing"
import { Secret } from "@modules/platform/config"
import type { DatabaseConnectionOptions } from "./database.options"
import { cliDatabaseConnections, type CliDatabaseSelection } from "./database-selection.mapper"

const MAPPER = Symbol("DATABASE_SELECTION_MAPPER")

/** A parsed connection of the named database; the mapper only orders them. */
const connection = (name: string): DatabaseConnectionOptions => ({
    name,
    provider: "postgres",
    url: new Secret("postgresql://app_be@127.0.0.1:5432/postgres"),
    schema: name,
})

/** The three databases the modules of the cli read, built inside each test. */
const required = (): Pick<CliDatabaseSelection, "commerce" | "core" | "career"> => ({
    commerce: connection("commerce"),
    core: connection("core"),
    career: connection("career"),
})

/** The mapper under test, resolved through a testing module. */
const mapper = async (): Promise<typeof cliDatabaseConnections> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: MAPPER, useValue: cliDatabaseConnections }],
    }).compile()
    return moduleRef.get<typeof cliDatabaseConnections>(MAPPER)
}

describe("cliDatabaseConnections", () => {
    it("opens commerce, core and career without identity, which no module of the cli reads", async () => {
        const connections = await mapper()

        expect(connections({ identity: undefined, ...required() }).map((item) => item.name)).toEqual(["commerce", "core", "career"])
    })

    it("opens a declared identity database first, in registration order", async () => {
        const connections = await mapper()

        expect(connections({ identity: connection("identity"), ...required() }).map((item) => item.name)).toEqual([
            "identity",
            "commerce",
            "core",
            "career",
        ])
    })
})
