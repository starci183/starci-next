// Loaded before Next's own server in the images of fe/apps (`node --import`). The proxy in front of it (Traefik on k3s, 90 seconds by default) reuses its
// connections; a server that closes first (Node by itself: 5 seconds after an answer, 60 on a connection not used yet) can close just as the proxy sends the next
// request on one, and a person gets a 502. Next can set only the first of the two, so both are set here, on the server Node names with its first request (the
// health probe, before the proxy sends any). Once the server is told to stop, a connection closes with its last answer, and one that never carried a request closes
// at once (Node leaves those open), so a kept one never holds the shutdown.
// The back end does the same in be/src/modules/platform/http-security/edge-security.service.ts.
import { subscribe } from "node:diagnostics_channel"
import type { Server, ServerResponse } from "node:http"
import type { Socket } from "node:net"

/** The message of Node's channel: the request that starts, with the server that took it. */
interface RequestStart {
    readonly server: Server
    readonly response: ServerResponse
}

/** The message of Node's channel: a connection a server of this process accepted. */
interface Accepted {
    readonly socket: Socket
}

const open = new Set<Socket>()
const known = new WeakSet<Server>()

/** Sets both limits, and closes the connections without a request when the server is told to stop. */
const outlastProxy = (server: Server): void => {
    known.add(server)
    server.keepAliveTimeout = 120_000
    server.headersTimeout = 125_000
    const close = server.close.bind(server)
    server.close = (ended) => {
        close(ended)
        for (const socket of open) if (socket.bytesRead === 0) socket.destroy()
        return server
    }
}

subscribe("net.server.socket", (message) => {
    const { socket } = message as Accepted
    open.add(socket)
    socket.once("close", () => open.delete(socket))
})

subscribe("http.server.request.start", (message) => {
    const { server, response } = message as RequestStart
    if (!known.has(server)) outlastProxy(server)
    response.once("close", () => {
        if (!server.listening) server.closeIdleConnections()
    })
})
