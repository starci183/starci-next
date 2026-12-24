import type { EnvSource } from "@modules/platform/config"

/** Where the reads of career-api go. */
export interface CareerReadsConfig {
    /** The GraphQL address of career-api. */
    readonly graphqlUrl: string
}

/** Reads `CAREER_API_URL`, the origin of career-api; without it the app does not start. */
export const parseCareerReadsConfig = (env: EnvSource): CareerReadsConfig => ({
    graphqlUrl: `${env.url("CAREER_API_URL").replace(/\/$/u, "")}/graphql/career`,
})
