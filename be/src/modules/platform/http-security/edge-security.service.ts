import type { INestApplication } from "@nestjs/common"
import type { Express, RequestHandler } from "express"
import { HttpSecurityError, HttpSecurityErrorCode } from "./errors/http-security.error"
import type { HttpSecurityOptions } from "./http-security.options"

/** The express application behind the Nest adapter. Nest types the instance `any`; it is read as `unknown` and checked before use. */
const isExpressApplication = (value: unknown): value is Express =>
    (typeof value === "function" || (typeof value === "object" && value !== null)) &&
    typeof Reflect.get(value, "disable") === "function" &&
    typeof Reflect.get(value, "set") === "function"

const expressOf = (app: INestApplication): Express => {
    const instance: unknown = app.getHttpAdapter().getInstance()
    if (!isExpressApplication(instance))
        throw new HttpSecurityError({ code: HttpSecurityErrorCode.RequestInvalid, params: { fields: "HTTP_ADAPTER" } })
    return instance
}

/**
 * The largest JSON body the API parses. The largest input a door accepts is a lesson attempt: 20 files of up to 100,000
 * characters, a 20,000-character answer and its smaller fields, about 2.1 million characters. JSON escaping and UTF-8
 * (up to 3 bytes for a Vietnamese character) can nearly triple that, so a valid attempt always fits and reaches the
 * validator, which refuses an oversized one with its field errors instead of a bare 413.
 */
export const HTTP_JSON_BODY_LIMIT = "7mb"

/**
 * How long the API keeps an idle connection. The ingress reuses its connections to the API and drops an idle one after 90
 * seconds (Traefik's default); a server that closes first (Node's default is 5 seconds) can close just as the ingress sends
 * the next request on it, and the visitor gets a 502. So the API always outlasts the ingress.
 */
export const HTTP_KEEP_ALIVE_MS = 120_000

/**
 * How long a connection may stay open before its first request is complete. The ingress also keeps connections it opened and
 * has not used yet; Node counts those from their opening and closes them after 60 seconds by default, before the ingress does.
 */
export const HTTP_HEADERS_TIMEOUT_MS = 125_000

/** The declared ingress hop count and the environment in which HTTP origins may be used. */
export interface HttpEdgeOptions {
    /** Exact trusted proxy hops; the standard API stack has one ingress in front of it. */
    readonly trustProxy: number
}

/** Validates exact browser origins at boot, before CORS can admit a request. */
export const validateAllowedOrigins = (origins: ReadonlyArray<string>, allowHttpOrigins: boolean): Array<string> => {
    if (origins.length === 0)
        throw new HttpSecurityError({
            code: HttpSecurityErrorCode.RequestInvalid,
            params: { fields: "HTTP_SECURITY_ALLOWED_ORIGINS" },
        })
    return origins.map((origin) => {
        const parsed = URL.canParse(origin) ? new URL(origin) : undefined
        if (
            parsed === undefined ||
            origin.includes("*") ||
            parsed.origin !== origin ||
            (parsed.protocol !== "https:" && !(allowHttpOrigins && parsed.protocol === "http:"))
        )
            throw new HttpSecurityError({
                code: HttpSecurityErrorCode.RequestInvalid,
                params: { fields: "HTTP_SECURITY_ALLOWED_ORIGINS" },
            })
        return origin
    })
}

/** Security headers of the API's data and probe responses, including errors. */
export const securityHeaders: RequestHandler = (_request, response, next) => {
    response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    response.setHeader("X-Content-Type-Options", "nosniff")
    response.setHeader("X-Frame-Options", "DENY")
    response.setHeader("Referrer-Policy", "no-referrer")
    response.setHeader("Content-Security-Policy", "default-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    next()
}

/** What the edge policy sets and calls on the listening server. */
export interface KeepAliveListener {
    /** Milliseconds an idle connection stays open. */
    keepAliveTimeout: number
    /** Milliseconds until the headers of a request must have arrived, counted from the opening on a new connection. */
    headersTimeout: number
    /** False from the moment the server is told to stop. */
    readonly listening: boolean
    /** Closes every connection that carries no request. */
    closeIdleConnections: () => void
}

/**
 * Lets a stopping server end with its last answer. The stop closes the connections that are idle at that moment; one that still
 * carries a request becomes idle after it and would then hold the server open for the whole keep-alive time, longer than the
 * grace a pod gets, so the shutdown hooks would never run.
 */
const closeIdleOnceStopping =
    (listener: KeepAliveListener): RequestHandler =>
    (_request, response, next) => {
        response.once("close", () => {
            if (!listener.listening) listener.closeIdleConnections()
        })
        next()
    }

/** Installs the API edge policy once: validated CORS, security headers, a declared numeric ingress hop count and idle connections that outlast the ingress. */
export const applyHttpSecurity = (
    app: INestApplication<KeepAliveListener>,
    options: HttpSecurityOptions,
    edge: HttpEdgeOptions,
): void => {
    const origins = validateAllowedOrigins(options.allowedOrigins, options.allowHttpOrigins === true)
    if (!Number.isSafeInteger(edge.trustProxy) || edge.trustProxy < 0)
        throw new HttpSecurityError({
            code: HttpSecurityErrorCode.RequestInvalid,
            params: { fields: "HTTP_SECURITY_TRUST_PROXY" },
        })
    const server = expressOf(app)
    server.disable("x-powered-by")
    server.set("trust proxy", edge.trustProxy)
    const listener = app.getHttpServer()
    listener.keepAliveTimeout = HTTP_KEEP_ALIVE_MS
    listener.headersTimeout = HTTP_HEADERS_TIMEOUT_MS
    app.use(closeIdleOnceStopping(listener))
    app.use(securityHeaders)
    app.enableCors({ origin: origins, credentials: true })
}
