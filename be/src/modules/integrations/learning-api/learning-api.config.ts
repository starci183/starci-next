import type { EnvSource } from "@modules/platform/config"
import type { LearningApiModuleOptions } from "./learning-api.options"

/**
 * Reads the address of learning-api: `LEARNING_API_URL` names its origin inside the cluster; without it the issuer, the public
 * origin whose ingress routes every service. The client calls `/graphql/learning` there.
 */
export const parseLearningApiConfig = (env: EnvSource): LearningApiModuleOptions => ({
    graphqlUrl: new URL("/graphql/learning", env.optional("LEARNING_API_URL") ?? env.string("AUTH_JWT_ISSUER")).href,
})
