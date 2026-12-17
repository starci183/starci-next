import { openLoopbackServer, type LoopbackServer } from "@modules/platform/http"
import { SystemIdsService } from "@modules/platform/ids"
import type { FlowSink, OpenedSink, SinkEvent } from "./check-flow.port"

/** The most events one sink keeps, and the bytes of one event. */
export const SINK_EVENTS_MAX = 50
export const SINK_EVENT_BYTES_MAX = 65_536

const ids = new SystemIdsService()

/**
 * A sink on the learner's own machine: a listener on 127.0.0.1 that keeps what the learner's app POSTs to
 * `http://127.0.0.1:<port>/sink/<id>`. The CLI opens it for the e2e flow of an outbox concept; the server has its own public sink.
 */
export class LocalFlowSink implements FlowSink {
    private readonly events = new Map<string, Array<SinkEvent>>()
    private server: LoopbackServer | null = null

    /** Opens a sink, starting the listener on first use. */
    async open(): Promise<OpenedSink> {
        const server = await this.listen()
        const id = ids.next()
        this.events.set(id, [])
        return { id, url: `http://127.0.0.1:${server.port}/sink/${id}` }
    }

    /** The events received so far. */
    received(id: string): Promise<ReadonlyArray<SinkEvent>> {
        return Promise.resolve([...(this.events.get(id) ?? [])])
    }

    /** Forgets the sink, and stops the listener when no sink is open. */
    async close(id: string): Promise<void> {
        this.events.delete(id)
        if (this.events.size === 0) await this.stop()
    }

    /** Stops the listener. */
    stop(): Promise<void> {
        const server = this.server
        this.server = null
        return server === null ? Promise.resolve() : server.close()
    }

    private async listen(): Promise<LoopbackServer> {
        if (this.server !== null) return this.server
        const server = await openLoopbackServer({
            maxBytes: SINK_EVENT_BYTES_MAX,
            onRequest: (request) => {
                const id = /^\/sink\/([\w-]+)$/u.exec(request.url)?.[1]
                const list = id === undefined ? undefined : this.events.get(id)
                if (request.method !== "POST" || list === undefined) return 404
                if (request.body !== null && list.length < SINK_EVENTS_MAX) {
                    list.push({ headers: request.headers, body: request.body })
                }
                return 202
            },
        })
        this.server = server
        return server
    }
}
