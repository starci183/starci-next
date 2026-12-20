import { BUS, type MessageBus } from "@modules/integrations/bus"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { HTTP_CLIENT } from "@modules/platform/http"
import type { ProjectOptions } from "./project.options"

export { BUS } from "@modules/integrations/bus"
export { HTTP_CLIENT } from "@modules/platform/http"

/** Request shape for fetching GitHub OIDC JWKS documents. */
export interface ProjectJwksRequest {
    /** Correlation id the caller sends so the fetch can be traced in the logs. */
    readonly correlationId: string
    /** HTTP verb of the request; only GET is allowed, since JWKS documents are read and never written. */
    readonly method: "GET"
    /** Absolute URL of the GitHub OIDC JWKS document to fetch. */
    readonly url: string
    /** Longest wait for the response, in milliseconds, before the fetch fails. */
    readonly timeoutMs: number
}

/** Response shape returned when fetching GitHub OIDC JWKS documents. */
export interface ProjectJwksResponse {
    /** HTTP status code the JWKS server answered with. */
    readonly status: number
    /** Response body as parsed from the server; typed unknown, so the caller must validate it before use. */
    readonly body: unknown
}

/** Narrow HTTP port for fetching GitHub OIDC signing keys. */
export interface ProjectJwksHttp {
    /** Sends the JWKS request and resolves with the status and body the server returned. */
    request(req: ProjectJwksRequest): Promise<ProjectJwksResponse>
}

/** Injection token of the options of the project capability. */
export const PROJECT_OPTIONS: unique symbol = Symbol("domain.project.options")

/** Injects the options of the project capability. Parameter type: ProjectOptions. */
export const InjectProjectOptions = (): TypedParameterDecorator<ProjectOptions> =>
    injector<ProjectOptions>(PROJECT_OPTIONS)

/** Injects the application message bus for publishing project career events. Parameter type: MessageBus. */
export const InjectProjectBus = (): TypedParameterDecorator<MessageBus> => injector<MessageBus>(BUS)

/** Injects the JWKS HTTP fetcher for OIDC key fetches. Parameter type: ProjectJwksHttp. */
export const InjectProjectHttp = (): TypedParameterDecorator<ProjectJwksHttp> =>
    injector<ProjectJwksHttp>(HTTP_CLIENT)
