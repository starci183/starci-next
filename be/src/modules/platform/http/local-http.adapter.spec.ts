import { createServer } from "node:http"
import { Test } from "@nestjs/testing"
import { openLoopbackServer, sendLocalHttp, type LoopbackRequest, type LoopbackServer } from "./local-http.adapter"

const LOCAL_HTTP_ADAPTER: unique symbol = Symbol("http.local-http")

/** The adapter under test, resolved through a testing module as the unit spec standard asks. */
interface LocalHttpAdapter {
    readonly sendLocalHttp: typeof sendLocalHttp
    readonly openLoopbackServer: typeof openLoopbackServer
}

const adapter = async (): Promise<LocalHttpAdapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            {
                provide: LOCAL_HTTP_ADAPTER,
                useFactory: (): LocalHttpAdapter => ({ sendLocalHttp, openLoopbackServer }),
            },
        ],
    }).compile()
    return moduleRef.get<LocalHttpAdapter>(LOCAL_HTTP_ADAPTER)
}

describe("local http adapter", () => {
    const opened: Array<LoopbackServer> = []

    afterEach(async () => {
        await Promise.all(opened.splice(0).map((server) => server.close()))
    })

    it("hands the listener each request with lower-cased headers and answers the status it returns", async () => {
        const http = await adapter()
        const seen: Array<LoopbackRequest> = []
        const server = await http.openLoopbackServer({
            maxBytes: 1024,
            onRequest: (request) => {
                seen.push(request)
                return 202
            },
        })
        opened.push(server)

        const reply = await http.sendLocalHttp({
            method: "POST",
            url: `http://127.0.0.1:${server.port}/sink/a`,
            headers: { "X-Probe": "run-1", "content-type": "application/json" },
            body: '{"n":1}',
            timeoutMs: 5000,
            maxBytes: 1024,
        })

        expect(reply).toMatchObject({ ok: true, status: 202, body: "" })
        expect(seen).toHaveLength(1)
        expect(seen[0]).toMatchObject({ method: "POST", url: "/sink/a", body: '{"n":1}' })
        expect(seen[0]?.headers["x-probe"]).toBe("run-1")
    })

    it("hands a body over the listener cap as null", async () => {
        const http = await adapter()
        const bodies: Array<string | null> = []
        const server = await http.openLoopbackServer({
            maxBytes: 4,
            onRequest: (request) => {
                bodies.push(request.body)
                return 413
            },
        })
        opened.push(server)

        const reply = await http.sendLocalHttp({
            method: "POST",
            url: `http://127.0.0.1:${server.port}/`,
            headers: {},
            body: "far too long",
            timeoutMs: 5000,
            maxBytes: 1024,
        })

        expect(reply).toMatchObject({ ok: true, status: 413 })
        expect(bodies).toEqual([null])
    })
})

describe("local http adapter failures", () => {
    it("refuses a reply larger than the byte cap as too-large", async () => {
        const http = await adapter()
        const big = createServer((_request, response) => response.end("x".repeat(64)))
        await new Promise<void>((resolve) => big.listen(0, "127.0.0.1", () => resolve()))
        const address = big.address()
        const port = typeof address === "object" && address !== null ? address.port : 0

        const reply = await http.sendLocalHttp({
            method: "GET",
            url: `http://127.0.0.1:${port}/`,
            headers: {},
            body: null,
            timeoutMs: 5000,
            maxBytes: 8,
        })
        await new Promise<void>((done) => big.close(() => done()))

        expect(reply).toEqual({ ok: false, error: "too-large" })
    })

    it("answers network, never throwing, when nothing listens", async () => {
        const http = await adapter()
        const server = await http.openLoopbackServer({ maxBytes: 1024, onRequest: () => 200 })
        const port = server.port
        await server.close()

        const refused = await http.sendLocalHttp({
            method: "GET",
            url: `http://127.0.0.1:${port}/`,
            headers: {},
            body: null,
            timeoutMs: 5000,
            maxBytes: 1024,
        })

        expect(refused).toEqual({ ok: false, error: "network" })
    })
})
