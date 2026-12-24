import type { EnvSource } from "@modules/platform/config"
import type { IdentityApiModuleOptions } from "./identity-api.options"

/**
 * Reads the address of identity-api: the service that serves the token keys is identity-api itself, so its GraphQL door is on the
 * origin of `AUTH_JWKS_URI`, or of the issuer when no key address is named. That origin reaches it directly and through the ingress.
 */
export const parseIdentityApiConfig = (env: EnvSource): IdentityApiModuleOptions => ({
    graphqlUrl: new URL("/graphql/identity", env.optional("AUTH_JWKS_URI") ?? env.string("AUTH_JWT_ISSUER")).href,
})
