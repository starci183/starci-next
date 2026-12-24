import type { EnvSource } from "@modules/platform/config"
import type { CareerApiModuleOptions } from "./career-api.options"

/**
 * Reads the address of career-api: `CAREER_API_URL` names its origin inside the cluster; without it the issuer, the public origin
 * whose ingress routes every service. The client calls `/graphql/career` there.
 */
export const parseCareerApiConfig = (env: EnvSource): CareerApiModuleOptions => ({
    graphqlUrl: new URL("/graphql/career", env.optional("CAREER_API_URL") ?? env.string("AUTH_JWT_ISSUER")).href,
})
