import type { InjectionToken } from "@nestjs/common"
import type { Secret } from "@modules/platform/config"

/** How many requests a caller may send per window, per tier. */
export interface RateLimitOptions {
    /** The length of one window in milliseconds. */
    readonly windowMs: number
    /** Requests per window for the default tier. */
    readonly defaultLimit: number
    /** Requests per window for the strict tier (authentication handshakes). */
    readonly strictLimit: number
    /** Requests per window for the webhook tier (signed provider webhooks), counted apart from the strict tier. */
    readonly webhookLimit: number
    /** Requests per window from one address on the doors other services call with the credential of a person or device: one address there is a whole service. */
    readonly serviceLimit: number
}

/** The signing proof configured for one webhook provider. */
export interface WebhookProviderOptions {
    /** The secret the provider signs deliveries with. */
    readonly secret: Secret
    /** The maximum age or clock skew of one delivery, in milliseconds. */
    readonly toleranceMs: number
}

/** Options of the http-security capability. */
export interface HttpSecurityOptions {
    /** The origins allowed to send state-changing requests from a browser. */
    readonly allowedOrigins: ReadonlyArray<string>
    /** Plain HTTP origins are admitted only by a development or test environment reader. */
    readonly allowHttpOrigins?: boolean
    /** The API schema may be introspected only by a development or test environment reader; never in production. */
    readonly exposeSchema?: boolean
    /** The rate limit tiers. */
    readonly rateLimit: RateLimitOptions
    /** Signed-webhook providers keyed by their generated route name. */
    readonly webhooks: Readonly<Record<string, WebhookProviderOptions>>
}

/** What `HttpSecurityModule.register` takes: the options, and the connection of the app's own database that holds its rate windows. */
export interface HttpSecurityModuleOptions extends HttpSecurityOptions {
    /** The token of the shared entity manager of the app's own database, whose `http_security_rate_windows` table the rate limit counts in. */
    readonly connection: InjectionToken
}
