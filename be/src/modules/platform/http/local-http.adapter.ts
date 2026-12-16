import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http"

/** Request parameters for a bounded local HTTP fetch (CLI / loopback use). */
export interface LocalFetchRequest {
    /** HTTP method. */
    readonly method: string
    /** Target URL. */
    readonly url: string
    /** Request headers. */
    readonly headers: Readonly<Record<string, string>>
    /** Optional request body. */
    readonly body: string | null
    /** Per-request timeout in milliseconds. */
    readonly timeoutMs: number
    /** Maximum response bytes accepted. */
    readonly maxBytes: number
}

/** Response from a bounded local HTTP fetch. */
export type LocalFetchReply =
    | {
          readonly ok: true
          readonly status: number
          readonly headers: Readonly<Record<string, string>>
          readonly body: string
      }
    | { readonly ok: false; readonly error: string }

/** Handle to a loopback HTTP listener started on 127.0.0.1. */
export interface LoopbackServer {
    /** The bound ephemeral port. */
    readonly port: number
    /** Stops the listener. */
    close(): Promise<void>
}

/** Incoming request passed to a loopback listener callback. */
export interface LoopbackRequest {
    /** HTTP method. */
    readonly method: string
    /** Request URL path. */
    readonly url: string
    /** Lowercased request headers. */
    readonly headers: Readonly<Record<string, string>>
    /** UTF-8 body capped at maxBytes, or null if the payload exceeded maxBytes. */
    readonly body: string | null
}

/** Handler for a loopback HTTP listener; returns the HTTP status code to reply with. */
export type LoopbackHandler = (request: LoopbackRequest) => number

/** Options for starting a loopback HTTP listener. */
export interface LoopbackServerOptions {
    /** Maximum request body size in bytes. */
    readonly maxBytes: number
    /** Request handler returning the HTTP status code. */
    readonly onRequest: LoopbackHandler
}

const flattenHeaders = (headers: Headers): Record<string, string> => {
    const flat: Record<string, string> = {}
    headers.forEach((value, name) => {
        flat[name.toLowerCase()] = value
    })
    return flat
}

const incomingHeaders = (request: IncomingMessage): Record<string, string> =>
    Object.fromEntries(
        Object.entries(request.headers).flatMap(([name, value]) => {
            if (typeof value === "string") return [[name, value]]
            if (Array.isArray(value)) return [[name, value.join(", ")]]
            return []
        }),
    )

/** Sends one bounded local HTTP request without redirects; never throws. */
export const sendLocalHttp = async (request: LocalFetchRequest): Promise<LocalFetchReply> => {
    try {
        const response = await fetch(request.url, {
            method: request.method,
            headers: request.headers,
            body: request.body,
            redirect: "manual",
            signal: AbortSignal.timeout(request.timeoutMs),
        })
        const bytes = Buffer.from(await response.arrayBuffer())
        if (bytes.length > request.maxBytes) return { ok: false, error: "too-large" }
        return {
            ok: true,
            status: response.status,
            headers: flattenHeaders(response.headers),
            body: bytes.toString("utf8"),
        }
    } catch (cause) {
        return { ok: false, error: cause instanceof Error && cause.name === "TimeoutError" ? "timeout" : "network" }
    }
}

const closeServer = (server: Server): Promise<void> =>
    new Promise<void>((done) => {
        server.close(() => done())
    })

/** Opens an HTTP listener on 127.0.0.1 with an ephemeral port. */
export const openLoopbackServer = (options: LoopbackServerOptions): Promise<LoopbackServer> => {
    const server: Server = createServer((request: IncomingMessage, response: ServerResponse) => {
        const chunks: Array<Buffer> = []
        let size = 0
        request.on("data", (chunk: Buffer) => {
            size += chunk.length
            if (size <= options.maxBytes) chunks.push(chunk)
        })
        request.on("end", () => {
            const status = options.onRequest({
                method: request.method ?? "",
                url: request.url ?? "",
                headers: incomingHeaders(request),
                body: size <= options.maxBytes ? Buffer.concat(chunks).toString("utf8") : null,
            })
            response.writeHead(status).end()
        })
    })
    return new Promise<LoopbackServer>((resolve) => {
        server.listen(0, "127.0.0.1", () => {
            const addr = server.address()
            const port = typeof addr === "object" && addr !== null ? addr.port : 0
            resolve({ port, close: () => closeServer(server) })
        })
    })
}
