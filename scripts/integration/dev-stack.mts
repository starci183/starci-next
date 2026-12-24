// dev-stack.mts - DEV ONLY: how the integration scripts reach the services of the loopback dev stack: the one ingress, the GraphQL path of the
// service that owns an operation, and the database url of one service. Nothing here prints a secret; only a file path or a URL held in memory.
import { spawnSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { buildSchema, Kind, parse, type GraphQLObjectType } from "graphql"

/** The dev ingress: it routes `/auth`, `/graphql/<service>`, `/webhooks`, `/api/relay` and `/socket.io` to the service that serves each. */
export const DEV_INGRESS = "http://localhost:3280"

const LOOPBACK = new Set<string>(["localhost", "127.0.0.1", "[::1]", "::1"])

/** Parses a URL that must be on loopback; anything else throws. */
export const loopbackUrl = (value: string, what: string): URL => {
    const url = new URL(value)
    if (!LOOPBACK.has(url.hostname)) throw new Error(`refusing ${url.origin}: ${what} must be on loopback`)
    return url
}

const CONTRACTS = join("be", "contracts")

/** `<operation kind> <root field>` of every contract, with the service that serves it. */
const readRootFields = (): ReadonlyMap<string, string> => {
    const owners = new Map<string, string>()
    for (const folder of readdirSync(CONTRACTS)) {
        const file = join(CONTRACTS, folder, "schema.graphql")
        if (!folder.endsWith("-api") || !existsSync(file)) continue
        const schema = buildSchema(readFileSync(file, "utf8"))
        const roots: ReadonlyArray<readonly [string, GraphQLObjectType | null | undefined]> = [
            ["query", schema.getQueryType()],
            ["mutation", schema.getMutationType()],
        ]
        for (const [kind, type] of roots)
            for (const field of Object.keys(type?.getFields() ?? {}))
                owners.set(`${kind} ${field}`, folder.slice(0, -4))
    }
    return owners
}
let rootFields: ReadonlyMap<string, string> | undefined

/** The ingress path of the service that owns an operation (`/graphql/career`), read from be/contracts; an operation nobody serves throws. */
export const graphqlPathOf = (query: string): string => {
    rootFields ??= readRootFields()
    const [operation] = parse(query).definitions
    if (operation?.kind !== Kind.OPERATION_DEFINITION) throw new Error("the document holds no operation")
    const services = new Set<string>()
    for (const field of operation.selectionSet.selections) {
        const name = field.kind === Kind.FIELD ? field.name.value : field.kind
        const service = rootFields.get(`${operation.operation} ${name}`)
        if (service === undefined) throw new Error(`no service serves ${operation.operation} ${name} (be/contracts)`)
        services.add(service)
    }
    if (services.size !== 1) throw new Error(`one operation asks several services: ${[...services].join(", ")}`)
    return `/graphql/${[...services].join("")}`
}

/** Opens one sealed value of dev/app (never any other env) and answers the host-local file that holds it. */
export const devSecretFile = (member: string, key: string): string => {
    const run = spawnSync(`npx starci app secret get --env dev/app ${member} ${key} --to-file`, {
        encoding: "utf8",
        shell: true,
    })
    const file = /^[A-Z0-9_]+_FILE=([^\r\n]+)/m.exec(`${run.stdout ?? ""}\n${run.stderr ?? ""}`)?.[1]?.trim()
    if (run.status !== 0 || file === undefined)
        throw new Error(`could not open the dev custody for ${member}/${key} (exit ${run.status})`)
    return file
}

/**
 * The url file `stack up` writes for each database, beside the db custody: a process bound to a database (`processes[].database` of
 * .starcistacks/application-stacks.yaml) gets a file with its own name, the unit's own database has the plain key.
 */
const DATABASE_FILES = {
    commerce: "COMMERCE_DB_URL.commerce-api",
    core: "CORE_DB_URL",
    career: "CAREER_DB_URL.career-api",
} as const
export type DevDatabase = keyof typeof DATABASE_FILES

let custodyFolder: string | undefined
/** The file that holds the url of one service's database (its app role); refuses one that is missing or not on loopback. */
export const databaseUrlFile = (database: DevDatabase): string => {
    custodyFolder ??= dirname(devSecretFile("db", "DB_OWNER_PASSWORD"))
    const file = join(custodyFolder, DATABASE_FILES[database])
    if (!existsSync(file)) throw new Error(`no url of the ${database} database: start the dev stack first`)
    loopbackUrl(readFileSync(file, "utf8").trim(), `the ${database} database`)
    return file
}

/** The url of one service's database, for a `pg` client. */
export const databaseUrl = (database: DevDatabase): string => readFileSync(databaseUrlFile(database), "utf8").trim()

/** The administrator url of the same database server: `auth.users`, which no service role may write, is reachable only by it. */
export const adminDatabaseUrl = (): string => {
    const url = new URL(databaseUrl("core"))
    url.username = "postgres"
    url.password = encodeURIComponent(readFileSync(devSecretFile("db", "POSTGRES_PASSWORD"), "utf8").trim())
    return url.href
}
