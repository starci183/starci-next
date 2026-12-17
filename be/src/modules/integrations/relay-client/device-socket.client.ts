import { io } from "socket.io-client"
import { isRecord } from "@modules/platform/primitives"
import type { DeviceConnection, DeviceHandlers } from "./relay-client.contracts"

const noopFinish = (_reason: string): void => undefined

/** The longest the socket waits between two attempts to get back after a cut. */
const RECONNECT_MAX_MS = 30_000

/** Connect errors that mean the device is no longer allowed in; retrying cannot help. */
const REFUSED = /REVOKED|UNAUTHORI[SZ]ED|FORBIDDEN/iu

interface DeviceSocketLike {
    on(event: "relay" | "connect" | "disconnect" | "connect_error", listener: (arg: unknown) => void): unknown
    connect(): unknown
    close(): unknown
}

interface DeviceSocketOptions {
    readonly transports: Array<string>
    readonly reconnection: boolean
    readonly reconnectionDelayMax: number
    readonly auth: (give: (payload: Record<string, unknown>) => void) => void
}

type DeviceSocketFactory = (url: string, opts: DeviceSocketOptions) => DeviceSocketLike

/**
 * Opens the push-only device socket of the relay (namespace `/device`, websocket, the device token in the handshake) and hands
 * every frame to the handler. It sends nothing but the handshake: the relay never reads an event from a device. After a cut it
 * reconnects and resumes after the last frame id it took, so a run request is neither lost nor repeated.
 */
export const openDeviceSocket = (
    baseUrl: string,
    deviceToken: string,
    handlers: DeviceHandlers,
    connect: DeviceSocketFactory = io,
): DeviceConnection => {
    let after: string | undefined
    let finish: (reason: string) => void = noopFinish
    const ended = new Promise<string>((resolve) => {
        finish = resolve
    })
    const socket = connect(`${baseUrl}/device`, {
        transports: ["websocket"],
        reconnection: true,
        reconnectionDelayMax: RECONNECT_MAX_MS,
        auth: (give) => give({ deviceToken, ...(after === undefined ? {} : { after }) }),
    })
    socket.on("relay", (frame: unknown) => {
        const id = isRecord(frame) ? frame["id"] : undefined
        if (typeof id === "string" && !id.startsWith("hello:") && !id.startsWith("bye:")) after = id
        handlers.onFrame(frame)
    })
    socket.on("connect", () => handlers.onStatus("connected"))
    socket.on("disconnect", (reason: unknown) => {
        const text = String(reason)
        handlers.onStatus(`disconnected (${text}); reconnecting`)
        // socket.io does not retry a disconnect the server asked for; a relay restart must not leave the learner listening to nothing.
        if (text === "io server disconnect") socket.connect()
    })
    socket.on("connect_error", (error: unknown) => {
        const message = error instanceof Error ? error.message : String(error)
        if (REFUSED.test(message)) {
            socket.close()
            finish(`StarCi refused this device (${message}). Run starci-relay login again.`)
            return
        }
        handlers.onStatus(`cannot connect (${message}); retrying`)
    })
    return {
        ended,
        close: () => {
            socket.close()
            finish("closed")
        },
    }
}
