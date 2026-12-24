// The service that owns each GraphQL operation of the front end, read from the contracts and never written by hand.
// Run `npm run codegen && node scripts/build-operation-services.mts` after an operation or a contract changed, and commit the map it writes
// (`src/modules/api/graphql/clients/operation-services.ts` of each app, beside the endpoints that read it). The map is typed by the documents codegen generates, so the typecheck of the app
// fails when an operation is missing from it or no longer exists. The production build of the app (next.config.ts) runs this with `--check`, which writes
// nothing and fails when the map names a wrong owner. The owner of an operation is the one service whose contract
// (be/contracts/<service>-api/schema.graphql) accepts the whole document. No owner, or two of them, fails the command: nothing falls back to a default.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { buildSchema, Kind, validate, type DocumentNode, type GraphQLSchema } from "graphql"

// Every path below is read from the repository root, whatever folder it is started in.
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."))

const isCheck = process.argv.includes("--check")
const CONTRACTS = path.join("be", "contracts")
const FE_APPS = path.join("fe", "apps")
const CONTRACT_FOLDER = /^(.+)-api$/u
/** A named operation inside a `gql` template: codegen reads the operation folders only, so one written elsewhere has to be found here. */
const GQL_TEMPLATE = /\bgql`([^`]*)`/gu
const OPERATION_NAME = /^\s*(?:query|mutation|subscription)\s+(\w+)/gmu

const byCodeUnit = (left: string, right: string): number => {
    if (left === right) return 0
    return left < right ? -1 : 1
}

const readContracts = (): ReadonlyMap<string, GraphQLSchema> => {
    const contracts = new Map<string, GraphQLSchema>()
    for (const folder of fs.readdirSync(CONTRACTS).sort(byCodeUnit)) {
        const file = path.join(CONTRACTS, folder, "schema.graphql")
        const service = CONTRACT_FOLDER.exec(folder)?.[1]
        if (service !== undefined && fs.existsSync(file))
            contracts.set(service, buildSchema(fs.readFileSync(file, "utf8")))
    }
    return contracts
}

const isDocument = (value: unknown): value is DocumentNode =>
    typeof value === "object" && value !== null && "kind" in value && value.kind === Kind.DOCUMENT

/** The operations codegen generated for one app, by name. */
const generatedOperations = async (generated: string): Promise<ReadonlyMap<string, DocumentNode>> => {
    const operations = new Map<string, DocumentNode>()
    const module: Readonly<Record<string, unknown>> = await import(
        pathToFileURL(path.resolve(generated, "graphql.ts")).href
    )
    for (const document of Object.values(module).filter(isDocument)) {
        for (const definition of document.definitions) {
            if (definition.kind === Kind.OPERATION_DEFINITION && definition.name !== undefined)
                operations.set(definition.name.value, document)
        }
    }
    return operations
}

/** The operation names written anywhere in the source of one app, with the file of each. */
const writtenOperations = (source: string): ReadonlyMap<string, string> => {
    const written = new Map<string, string>()
    for (const entry of fs.readdirSync(source, { recursive: true, encoding: "utf8" })) {
        if (!/\.tsx?$/u.test(entry) || entry.includes("__generated__")) continue
        const text = fs.readFileSync(path.join(source, entry), "utf8")
        for (const [, template = ""] of text.matchAll(GQL_TEMPLATE)) {
            for (const [, name = ""] of template.matchAll(OPERATION_NAME)) written.set(name, entry)
        }
    }
    return written
}

/** The one service that accepts the document, or the reason there is none. */
const ownerOf = (
    document: DocumentNode,
    contracts: ReadonlyMap<string, GraphQLSchema>,
): { readonly service: string } | { readonly problem: string } => {
    const verdicts = [...contracts].map(([service, schema]) => ({ service, errors: validate(schema, document) }))
    const owners = verdicts.filter(({ errors }) => errors.length === 0).map(({ service }) => service)
    const [service] = owners
    if (service === undefined) {
        const reasons = verdicts.map((verdict) => `${verdict.service}: ${verdict.errors[0]?.message ?? ""}`)
        return { problem: `no service serves it (${reasons.join("; ")})` }
    }
    return owners.length === 1 ? { service } : { problem: `more than one service serves it (${owners.join(", ")})` }
}

/** The source of the map: typed by the name of every generated document, so the compiler refuses a missing or a surplus operation. */
const mapOf = (owners: string, lines: readonly string[]): string =>
    `import type * as generated from "../__generated__/graphql"

/** The name of every operation codegen generated a document for. */
export type OperationName = {
    [Key in keyof typeof generated]: Key extends \`\${infer Name}Document\` ? Name : never
}[keyof typeof generated]

/** The service that serves each operation, from be/contracts; never edited by hand (scripts/build-operation-services.mts). */
export const operationServices: Readonly<Record<OperationName, ${owners}>> = {
${lines.join("\n")}
}
`

const contracts = readContracts()
const problems: string[] = []
for (const app of fs.readdirSync(FE_APPS).sort(byCodeUnit)) {
    const source = path.join(FE_APPS, app, "src")
    const generated = path.join(source, "modules", "api", "graphql", "__generated__")
    if (!fs.existsSync(path.join(generated, "graphql.ts"))) continue
    const operations = await generatedOperations(generated)
    for (const [name, file] of writtenOperations(source)) {
        if (!operations.has(name))
            problems.push(`${app} ${name}: ${file} is outside the operation folders codegen reads, so it has no owner`)
    }
    const lines: string[] = []
    for (const [name, document] of [...operations].sort(([left], [right]) => byCodeUnit(left, right))) {
        const owner = ownerOf(document, contracts)
        if ("problem" in owner) problems.push(`${app} ${name}: ${owner.problem}`)
        else lines.push(`    ${name}: "${owner.service}",`)
    }
    const target = path.join(source, "modules", "api", "graphql", "clients", "operation-services.ts")
    const owners = [...contracts.keys()].map((service) => `"${service}"`).join(" | ")
    const map = mapOf(owners, lines)
    const committed = fs.existsSync(target) ? fs.readFileSync(target, "utf8").replaceAll("\r\n", "\n") : ""
    if (isCheck && committed !== map)
        problems.push(`${app}: ${target} is stale; run npm run codegen && node scripts/build-operation-services.mts`)
    if (!isCheck && problems.length === 0) fs.writeFileSync(target, map)
}
if (problems.length > 0) {
    process.stderr.write(`operation services: ${problems.length} problem(s)\n  ${problems.join("\n  ")}\n`)
    process.exitCode = 1
}
