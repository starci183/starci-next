// release-doors.mts - asks a new server the public questions of a deployed unit BEFORE its public names lead there.
//
// usage: node charts/starci-next/ci/release-doors.mts --env <staging/app|prod/app> --address <http://host:port>
//   address: where the ingress of the new server answers, such as http://127.0.0.1:30080 through an ssh forward. No name is looked up: each request
//   goes to this address and carries the public host name, as the edge will send it.
// Every check must pass within its time, or the exit code is 1. The first one tells the new release from the single service of v0.0.13, so that an
// address that still leads to the old server is red and not green.
import { readFileSync } from "node:fs"
import { request as http } from "node:http"
import { request as https } from "node:https"
import { setTimeout as sleep } from "node:timers/promises"
import { parseArgs } from "node:util"
import { parse } from "yaml"

const TRIES = 6
const PAUSE_MS = 5000
const REQUEST_MS = 10_000

const { values } = parseArgs({ options: { env: { type: "string" }, address: { type: "string" } } })
if (values.env !== "staging/app" && values.env !== "prod/app") throw new Error("--env staging/app or prod/app is required")
if (values.address === undefined) throw new Error("--address <http://host:port> is required")
const address = new URL(values.address)

const file = new URL(`../../../.starcistacks/${values.env}/infra/k3s/values.yaml`, import.meta.url)
const { routes } = parse(readFileSync(file, "utf8")) as { readonly routes: ReadonlyArray<{ readonly host: string }> }
const hostOf = (start: string): string => {
    const found = routes.find(({ host }) => host.startsWith(start))
    if (found === undefined) throw new Error(`no route of ${values.env} starts with ${start}`)
    return found.host
}
const app = hostOf("next.")
const api = hostOf("api.next.")
const storage = hostOf("minio.next.")

interface Door {
    readonly name: string
    readonly host: string
    readonly path: string
    readonly status: number
    readonly contains?: string
    readonly body?: string
}
const doors: ReadonlyArray<Door> = [
    // On the app host: v0.0.13 answers 404 there, while its api host answers every path below /graphql.
    { name: "the split release answers, not v0.0.13", host: app, path: "/graphql/identity", status: 200, contains: "__typename", body: '{"query":"{__typename}"}' },
    { name: "app home", host: app, path: "/", status: 200 },
    { name: "auth session door", host: api, path: "/auth/session", status: 401, contains: "IDENTITY_REFRESH_INVALID" },
    { name: "auth jwks", host: api, path: "/auth/jwks", status: 200, contains: "keys" },
    { name: "device socket through the app host", host: app, path: "/socket.io/?EIO=4&transport=polling", status: 400, contains: "Transport unknown" },
    { name: "storage liveness", host: storage, path: "/minio/health/live", status: 200 },
]

const knock = (door: Door): Promise<string> =>
    new Promise((resolve) => {
        const send = address.protocol === "https:" ? https : http
        const call = send(
            {
                host: address.hostname,
                port: address.port === "" ? undefined : Number(address.port),
                servername: door.host,
                method: door.body === undefined ? "GET" : "POST",
                path: door.path,
                headers: { host: door.host, "x-forwarded-proto": "https", ...(door.body === undefined ? {} : { "content-type": "application/json" }) },
                timeout: REQUEST_MS,
            },
            (answer) => {
                let text = ""
                answer.setEncoding("utf8")
                answer.on("data", (part: string) => { text += part })
                answer.on("error", (error) => { resolve(error.message) })
                answer.on("end", () => {
                    if (answer.statusCode !== door.status) resolve(`status ${String(answer.statusCode)}, expected ${door.status}`)
                    else resolve(door.contains === undefined || text.includes(door.contains) ? "" : `the answer lacks ${door.contains}`)
                })
            },
        )
        call.on("timeout", () => { call.destroy(new Error(`no answer within ${REQUEST_MS / 1000} seconds`)) })
        call.on("error", (error) => { resolve(error.message === "" ? "no connection" : error.message) })
        call.end(door.body)
    })

const judge = async (door: Door, left: number): Promise<string> => {
    const wrong = await knock(door)
    if (wrong === "" || left <= 1) return wrong
    await sleep(PAUSE_MS)
    return judge(door, left - 1)
}

const results = await Promise.all(doors.map(async (door) => ({ door, wrong: await judge(door, TRIES) })))
for (const { door, wrong } of results) process.stdout.write(`${wrong === "" ? "PASS" : "FAIL"}  ${door.name}  ${door.host}${door.path}${wrong === "" ? "" : `  ${wrong}`}\n`)
const red = results.filter(({ wrong }) => wrong !== "").length
process.stdout.write(red === 0 ? `all ${results.length} doors answer\n` : `${red} of ${results.length} doors are red: the address stays closed\n`)
process.exitCode = red === 0 ? 0 : 1
