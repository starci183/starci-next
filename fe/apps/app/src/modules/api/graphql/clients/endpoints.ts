import { createPublicEnv } from "@starci/next-data"
import { apiUrl } from "@/modules/config"
import { operationServices, type OperationName } from "../operation-services"

/** The four StarCi Next backend API services that serve GraphQL, REST, auth, and realtime doors. */
export type ApiService = "identity" | "commerce" | "learning" | "career"

const SERVICE_ENV_KEYS = {
    identity: "NEXT_PUBLIC_IDENTITY_API_URL",
    commerce: "NEXT_PUBLIC_COMMERCE_API_URL",
    learning: "NEXT_PUBLIC_LEARNING_API_URL",
    career: "NEXT_PUBLIC_CAREER_API_URL",
} as const satisfies Readonly<Record<ApiService, string>>

const serviceEnv = createPublicEnv([
    SERVICE_ENV_KEYS.identity,
    SERVICE_ENV_KEYS.commerce,
    SERVICE_ENV_KEYS.learning,
    SERVICE_ENV_KEYS.career,
])

const trimTrailingSlashes = (value: string): string => {
    let end = value.length
    while (end > 0 && value[end - 1] === "/") end -= 1
    return value.slice(0, end)
}

/** Returns the explicit service-specific origin when declared via `NEXT_PUBLIC_<SERVICE>_API_URL`, or undefined. */
export const explicitServiceOrigin = (service: ApiService): string | undefined => {
    const raw = serviceEnv.publicEnv(SERVICE_ENV_KEYS[service])
    return raw !== undefined && raw !== "" ? trimTrailingSlashes(raw) : undefined
}

/**
 * Resolves the origin for one backend service: the explicit `NEXT_PUBLIC_<SERVICE>_API_URL` when set,
 * otherwise the shared ingress origin `apiUrl()` (`NEXT_PUBLIC_API_URL`).
 */
export const serviceOrigin = (service: ApiService): string => explicitServiceOrigin(service) ?? apiUrl()

/**
 * Resolves the GraphQL endpoint URL for one backend service:
 * - `${NEXT_PUBLIC_<SERVICE>_API_URL}/graphql` when an explicit per-service origin is configured,
 * - `${apiUrl()}/graphql/${service}` when routed through the shared Traefik/Caddy ingress.
 */
export const serviceGraphqlUrl = (service: ApiService): string => {
    const explicit = explicitServiceOrigin(service)
    return explicit !== undefined ? `${explicit}/graphql` : `${apiUrl()}/graphql/${service}`
}

/** Resolves the origin that serves `/auth/*` doors (`identity-api`). */
export const identityAuthOrigin = (): string => serviceOrigin("identity")

/** Resolves the origin that serves `/socket.io` and `/api/relay/*` doors (`career-api`). */
export const careerSocketOrigin = (): string => serviceOrigin("career")

const isOperationName = (name: string | undefined): name is OperationName =>
    name !== undefined && Object.hasOwn(operationServices, name)

/** Resolves the service that owns a GraphQL operation; an operation the contracts give no owner is a programming error, never a default service. */
export const serviceForOperation = (operationName: string | undefined): ApiService => {
    if (!isOperationName(operationName))
        throw new Error(`GraphQL operation ${operationName ?? "(unnamed)"} has no owning service`)
    return operationServices[operationName]
}
