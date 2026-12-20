import { SystemClockService } from "@modules/platform/clock"
import { sendLocalHttp } from "@modules/platform/http"
import { SystemTimerService } from "@modules/platform/retry"
import type { FlowClock, FlowTransport, FlowWireReply, FlowWireRequest } from "./check-flow.port"

/** Limits a local transport puts on each request it sends, so a slow or oversized reply cannot hold a flow open. */
export interface LocalTransportCaps {
    /** The milliseconds one request may take. */
    readonly timeoutMs: number
    /** The bytes of a body read before the request gives up. */
    readonly maxBytes: number
}

const clock = new SystemClockService()
const timer = new SystemTimerService()

/**
 * The transport of a flow the learner's own machine runs (the CLI's e2e flows, CI): plain fetch with a deadline, a byte cap and no
 * redirect. The runner already holds every request to the project's base address; the server never uses this transport, it binds
 * the guarded probe client that reaches public addresses only.
 */
export class FetchFlowTransport implements FlowTransport {
    constructor(private readonly caps: LocalTransportCaps) {}

    /** Sends one request; it never throws. */
    send(request: FlowWireRequest): Promise<FlowWireReply> {
        return sendLocalHttp({
            method: request.method,
            url: request.url,
            headers: request.headers,
            body: request.body,
            timeoutMs: this.caps.timeoutMs,
            maxBytes: this.caps.maxBytes,
        })
    }
}

/** The clock of a flow run on a real machine. */
export const systemFlowClock: FlowClock = {
    now: () => clock.now().getTime(),
    sleep: (ms) =>
        new Promise<void>((resolve) => {
            timer.schedule(resolve, ms)
        }),
}
