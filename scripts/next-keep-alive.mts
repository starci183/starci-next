// Loaded before Next's own server in the images of fe/apps (`node --import`). The proxy in front of it (Traefik on k3s, 90 seconds by default) reuses its
// connections; a server that closes first (Node by itself: 5 seconds after an answer, 60 on a connection not used yet) can close just as the proxy sends the next
// request on one, and a person gets a 502. Next can set only the first of the two, so both are set here, on the server Node names with its first request (the
// health probe, before the proxy sends any). Once the server is told to stop, a connection closes with its last answer, so a kept one never holds the shutdown.
// The back end does the same in be/src/modules/platform/http-security/edge-security.service.ts.
import { subscribe } from "node:diagnostics_channel"
import type { Server, ServerResponse } from "node:http"

/** The message of Node's channel: the request that starts, with the server that took it. */
interface RequestStart {
    readonly server: Server
    readonly response: ServerResponse
}

subscribe("http.server.request.start", (message) => {
    const { server, response } = message as RequestStart
    server.keepAliveTimeout = 120_000
    server.headersTimeout = 125_000
    response.once("close", () => {
        if (!server.listening) server.closeIdleConnections()
    })
})
