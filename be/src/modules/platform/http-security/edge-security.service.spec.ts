import type { INestApplication } from "@nestjs/common"
import { Test } from "@nestjs/testing"
import type { Express, NextFunction, Request, Response } from "express"
import { mock } from "@starci/jest-preset"
import {
    applyHttpSecurity,
    HTTP_HEADERS_TIMEOUT_MS,
    HTTP_KEEP_ALIVE_MS,
    type KeepAliveListener,
    type ListenerEvents,
    outlastIngress,
    type ServerAnswer,
    type ServerConnection,
    securityHeaders,
    validateAllowedOrigins,
} from "./edge-security.service"
import type { HttpSecurityOptions } from "./http-security.options"

const HTTP_EDGE = Symbol("HTTP_EDGE")

const buildEdge = async () => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            {
                provide: HTTP_EDGE,
                useValue: { applyHttpSecurity, outlastIngress, securityHeaders, validateAllowedOrigins },
            },
        ],
    }).compile()
    return moduleRef.get<typeof import("./edge-security.service")>(HTTP_EDGE)
}

const options: HttpSecurityOptions = {
    allowedOrigins: ["https://web.example"],
    rateLimit: { windowMs: 1, defaultLimit: 1, strictLimit: 1, webhookLimit: 1, serviceLimit: 6 },
    webhooks: {},
}

/** What was asked to hear each event of a server. */
type Hearers = { [E in keyof ListenerEvents]: Array<(...args: ListenerEvents[E]) => void> }

/** A server that records what is asked of it, and who hears its events. */
const listenerOf = (listening: boolean) => {
    const hearers: Hearers = { connection: [], request: [] }
    const listener = {
        keepAliveTimeout: 0,
        headersTimeout: 0,
        listening,
        closeIdleConnections: jest.fn(),
        close: jest.fn<unknown, Parameters<KeepAliveListener["close"]>>(),
        on: <E extends keyof ListenerEvents>(event: E, told: (...args: ListenerEvents[E]) => void) =>
            hearers[event].push(told),
    }
    return { hearers, listener }
}

const appWithServer = () => {
    const server = mock<Express>()
    const adapter = mock<ReturnType<INestApplication["getHttpAdapter"]>>()
    adapter.getInstance.mockReturnValue(server)
    const app = mock<INestApplication<KeepAliveListener>>()
    app.getHttpAdapter.mockReturnValue(adapter)
    app.getHttpServer.mockReturnValue(mock<KeepAliveListener>())
    return { app, server }
}

describe("HTTP edge origin validation", () => {
    it("keeps exact HTTPS origins and admits HTTP only when explicitly enabled", async () => {
        const edge = await buildEdge()
        expect(edge.validateAllowedOrigins(["https://web.example", "https://admin.example:8443"], false)).toEqual([
            "https://web.example",
            "https://admin.example:8443",
        ])
        expect(edge.validateAllowedOrigins(["http://localhost:3000"], true)).toEqual(["http://localhost:3000"])
    })

    it.each([
        "*",
        "https://*.example",
        "https://web.example/",
        "https://web.example/path",
        "https://user:pass@web.example",
        "https://web.example?query=1",
        "https://web.example#hash",
        "not-an-origin",
        "",
        "ftp://web.example",
    ])("rejects wildcard, malformed and non-origin allowlist entry %s at boot", async (origin) => {
        const edge = await buildEdge()
        expect(() => edge.validateAllowedOrigins([origin], true)).toThrow("HTTP_SECURITY_REQUEST_INVALID")
    })

    it("rejects an empty allowlist and HTTP origins without development permission", async () => {
        const edge = await buildEdge()
        expect(() => edge.validateAllowedOrigins([], false)).toThrow("HTTP_SECURITY_REQUEST_INVALID")
        expect(() => edge.validateAllowedOrigins(["http://web.example"], false)).toThrow(
            "HTTP_SECURITY_REQUEST_INVALID",
        )
    })
})

describe("HTTP edge installation", () => {
    it("sets every API security header and continues the request", async () => {
        const edge = await buildEdge()
        const response = mock<Response>()
        const next: jest.MockedFunction<NextFunction> = jest.fn()
        edge.securityHeaders(mock<Request>(), response, next)
        expect(response.setHeader.mock.calls).toEqual([
            ["Strict-Transport-Security", "max-age=31536000; includeSubDomains"],
            ["X-Content-Type-Options", "nosniff"],
            ["X-Frame-Options", "DENY"],
            ["Referrer-Policy", "no-referrer"],
            ["Content-Security-Policy", "default-src 'none'; base-uri 'none'; frame-ancestors 'none'"],
        ])
        expect(next).toHaveBeenCalledTimes(1)
    })

    it("installs headers before CORS, removes x-powered-by and trusts the declared ingress hop count", async () => {
        const edge = await buildEdge()
        const { app, server } = appWithServer()
        edge.applyHttpSecurity(app, { ...options, allowHttpOrigins: false }, { trustProxy: 1 })
        expect(server.disable).toHaveBeenCalledWith("x-powered-by")
        expect(server.set).toHaveBeenCalledWith("trust proxy", 1)
        expect(app.use).toHaveBeenCalledWith(edge.securityHeaders)
        expect(app.enableCors).toHaveBeenCalledWith({ origin: ["https://web.example"], credentials: true })
        expect(app.use.mock.invocationCallOrder[0]).toBeLessThan(app.enableCors.mock.invocationCallOrder[0] ?? 0)
    })

    it("defaults manually supplied options to HTTPS and accepts explicit zero proxy hops", async () => {
        const edge = await buildEdge()
        const { app, server } = appWithServer()
        edge.applyHttpSecurity(app, options, { trustProxy: 0 })
        expect(server.set).toHaveBeenCalledWith("trust proxy", 0)
        expect(() =>
            edge.applyHttpSecurity(app, { ...options, allowedOrigins: ["http://web.example"] }, { trustProxy: 1 }),
        ).toThrow()
    })

    it("admits development HTTP origins when explicitly enabled", async () => {
        const edge = await buildEdge()
        const { app } = appWithServer()
        edge.applyHttpSecurity(
            app,
            { ...options, allowedOrigins: ["http://localhost:3000"], allowHttpOrigins: true },
            { trustProxy: 1 },
        )
        expect(app.enableCors).toHaveBeenCalledWith({ origin: ["http://localhost:3000"], credentials: true })
    })

    it.each([-1, 0.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
        "rejects unsafe proxy hop count %s",
        async (trustProxy) => {
            const edge = await buildEdge()
            const { app } = appWithServer()
            expect(() => edge.applyHttpSecurity(app, options, { trustProxy })).toThrow("HTTP_SECURITY_REQUEST_INVALID")
            expect(app.enableCors).not.toHaveBeenCalled()
        },
    )
})

describe("HTTP edge connections", () => {
    it("keeps an idle connection, used or not, longer than the ingress does, so the server never closes it first", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [
                {
                    provide: HTTP_EDGE,
                    useValue: { applyHttpSecurity, outlastIngress, securityHeaders, validateAllowedOrigins },
                },
            ],
        }).compile()
        const edge = moduleRef.get<typeof import("./edge-security.service")>(HTTP_EDGE)
        const app = moduleRef.createNestApplication<INestApplication<KeepAliveListener>>()
        const ingressIdleMs = 90_000
        expect(app.getHttpServer().keepAliveTimeout).toBeLessThan(ingressIdleMs)
        expect(app.getHttpServer().headersTimeout).toBeLessThan(ingressIdleMs)
        edge.applyHttpSecurity(app, options, { trustProxy: 1 })
        expect(app.getHttpServer().keepAliveTimeout).toBe(HTTP_KEEP_ALIVE_MS)
        expect(app.getHttpServer().keepAliveTimeout).toBeGreaterThan(ingressIdleMs)
        expect(app.getHttpServer().headersTimeout).toBe(HTTP_HEADERS_TIMEOUT_MS)
        expect(app.getHttpServer().headersTimeout).toBeGreaterThan(ingressIdleMs)
        await app.close()
    })

    it.each([
        ["keeps its connection while the server listens", true, 0],
        ["closes it once the server is stopping, so the stop ends with the last answer", false, 1],
    ])("after an answer: %s", async (_name, listening, closed) => {
        const edge = await buildEdge()
        const { hearers, listener } = listenerOf(listening)
        edge.outlastIngress(listener)
        const response = mock<ServerAnswer>()
        hearers.request[0]?.(mock<Request>(), response)
        expect(listener.closeIdleConnections).not.toHaveBeenCalled()
        response.once.mock.calls[0]?.[1]()
        expect(listener.closeIdleConnections).toHaveBeenCalledTimes(closed)
    })

    it("closes a connection that never carried a request when the server is told to stop, and no other", async () => {
        const edge = await buildEdge()
        const { hearers, listener } = listenerOf(true)
        const stop = listener.close
        edge.outlastIngress(listener)
        const unused = mock<ServerConnection>({ bytesRead: 0 })
        const used = mock<ServerConnection>({ bytesRead: 1 })
        const gone = mock<ServerConnection>({ bytesRead: 0 })
        for (const connection of [unused, used, gone]) hearers.connection[0]?.(connection)
        gone.once.mock.calls[0]?.[1]()
        const ended = jest.fn()
        listener.close(ended)
        expect(stop).toHaveBeenCalledWith(ended)
        expect(unused.destroy).toHaveBeenCalledTimes(1)
        expect(used.destroy).not.toHaveBeenCalled()
        expect(gone.destroy).not.toHaveBeenCalled()
    })
})

describe("HTTP edge adapter", () => {
    it.each([null, 1, {}, { disable: jest.fn() }])(
        "refuses an HTTP adapter whose instance %p is no express application",
        async (instance) => {
            const edge = await buildEdge()
            const { app } = appWithServer()
            const adapter = mock<ReturnType<INestApplication["getHttpAdapter"]>>()
            adapter.getInstance.mockReturnValue(instance)
            app.getHttpAdapter.mockReturnValue(adapter)
            expect(() => edge.applyHttpSecurity(app, options, { trustProxy: 1 })).toThrow(
                "HTTP_SECURITY_REQUEST_INVALID",
            )
            expect(app.enableCors).not.toHaveBeenCalled()
        },
    )

    it("accepts an express application that is a function or a plain object", async () => {
        const edge = await buildEdge()
        const callable = Object.assign(() => undefined, { disable: jest.fn(), set: jest.fn() })
        const plain = { disable: jest.fn(), set: jest.fn() }
        for (const server of [callable, plain]) {
            const { app } = appWithServer()
            const adapter = mock<ReturnType<INestApplication["getHttpAdapter"]>>()
            adapter.getInstance.mockReturnValue(server)
            app.getHttpAdapter.mockReturnValue(adapter)
            edge.applyHttpSecurity(app, options, { trustProxy: 1 })
            expect(server.disable).toHaveBeenCalledWith("x-powered-by")
            expect(server.set).toHaveBeenCalledWith("trust proxy", 1)
        }
    })
})
