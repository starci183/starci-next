import { Test } from "@nestjs/testing"
import { openLoopbackServer, type LoopbackServer } from "@modules/platform/http"
import { FetchFlowTransport, systemFlowClock, type LocalTransportCaps } from "./check-flow-fetch.client"

/** One request the loopback listener handed over. */
type LoopbackRequest = Parameters<Parameters<typeof openLoopbackServer>[0]["onRequest"]>[0]

const caps: LocalTransportCaps = { timeoutMs: 5000, maxBytes: 1024 }

const build = async (): Promise<FetchFlowTransport> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: FetchFlowTransport, useFactory: () => new FetchFlowTransport(caps) }],
    }).compile()
    return moduleRef.get(FetchFlowTransport)
}

describe("FetchFlowTransport", () => {
    let server: LoopbackServer
    const seen: Array<LoopbackRequest> = []

    beforeEach(async () => {
        seen.splice(0)
        server = await openLoopbackServer({
            maxBytes: 1024,
            onRequest: (request) => {
                seen.push(request)
                return 201
            },
        })
    })

    afterEach(async () => {
        await server.close()
    })

    it("sends the request as given and answers the response", async () => {
        const transport = await build()

        const reply = await transport.send({
            method: "PUT",
            url: `http://127.0.0.1:${server.port}/orders/1`,
            headers: { "x-starci-probe": "run-1" },
            body: "{}",
        })

        expect(reply).toMatchObject({ ok: true, status: 201, body: "" })
        expect(seen).toHaveLength(1)
        expect(seen[0]).toMatchObject({ method: "PUT", url: "/orders/1", body: "{}" })
        expect(seen[0]?.headers["x-starci-probe"]).toBe("run-1")
    })

    it("answers network, never throwing, when nothing listens", async () => {
        const transport = await build()
        const port = server.port
        await server.close()
        server = await openLoopbackServer({ maxBytes: 1, onRequest: () => 200 })

        const reply = await transport.send({ method: "GET", url: `http://127.0.0.1:${port}/`, headers: {}, body: null })

        expect(reply).toEqual({ ok: false, error: "network" })
    })
})

describe("systemFlowClock", () => {
    it("tells elapsed milliseconds and waits at least the asked time", async () => {
        const before = systemFlowClock.now()

        await systemFlowClock.sleep(20)

        expect(systemFlowClock.now() - before).toBeGreaterThanOrEqual(15)
    })
})
