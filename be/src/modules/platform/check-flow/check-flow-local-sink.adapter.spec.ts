import { Test } from "@nestjs/testing"
import { sendLocalHttp } from "@modules/platform/http"
import { LocalFlowSink, SINK_EVENTS_MAX } from "./check-flow-local-sink.adapter"

const build = async (): Promise<LocalFlowSink> => {
    const moduleRef = await Test.createTestingModule({ providers: [LocalFlowSink] }).compile()
    return moduleRef.get(LocalFlowSink)
}

/** The status a request to the sink got, or the error that kept it from any answer. */
const send = async (method: string, url: string, body: string | null): Promise<number | string> => {
    const reply = await sendLocalHttp({
        method,
        url,
        headers: { "x-event": "order.placed" },
        body,
        timeoutMs: 5000,
        maxBytes: 1024,
    })
    return reply.ok ? reply.status : reply.error
}

const post = (url: string, body: string): Promise<number | string> => send("POST", url, body)

describe("LocalFlowSink", () => {
    let sink: LocalFlowSink

    beforeEach(async () => {
        sink = await build()
    })

    afterEach(async () => {
        await sink.stop()
    })

    it("keeps what the app POSTs to an open sink, with its headers", async () => {
        const opened = await sink.open()

        const status = await post(opened.url, '{"id":1}')
        const events = await sink.received(opened.id)

        expect(opened.url).toMatch(new RegExp(`^http://127\\.0\\.0\\.1:\\d+/sink/${opened.id}$`, "u"))
        expect(status).toBe(202)
        expect(events).toHaveLength(1)
        expect(events[0]?.body).toBe('{"id":1}')
        expect(events[0]?.headers["x-event"]).toBe("order.placed")
    })

    it("answers 404 for an unknown sink or a method other than POST, keeping nothing", async () => {
        const opened = await sink.open()
        const origin = new URL(opened.url).origin

        const unknown = await post(`${origin}/sink/nobody`, "{}")
        const wrongPath = await post(`${origin}/other`, "{}")
        const read = await send("GET", opened.url, null)

        expect([unknown, wrongPath, read]).toEqual([404, 404, 404])
        await expect(sink.received(opened.id)).resolves.toEqual([])
    })

    it("shares one listener across open sinks and keeps their events apart", async () => {
        const first = await sink.open()
        const second = await sink.open()

        await post(second.url, "two")

        expect(new URL(first.url).port).toBe(new URL(second.url).port)
        await expect(sink.received(first.id)).resolves.toEqual([])
        await expect(sink.received(second.id)).resolves.toHaveLength(1)
    })

    it("keeps at most the event cap of one sink", async () => {
        const opened = await sink.open()

        for (let index = 0; index <= SINK_EVENTS_MAX; index += 1) await post(opened.url, String(index))

        await expect(sink.received(opened.id)).resolves.toHaveLength(SINK_EVENTS_MAX)
    })

    it("forgets a closed sink and stops the listener once no sink is open", async () => {
        const first = await sink.open()
        const second = await sink.open()

        await sink.close(first.id)
        const stillUp = await post(second.url, "x")
        await sink.close(second.id)
        const down = await post(second.url, "y")

        expect(stillUp).toBe(202)
        await expect(sink.received(first.id)).resolves.toEqual([])
        expect(down).toBe("network")
        await expect(sink.stop()).resolves.toBeUndefined()
    })
})
