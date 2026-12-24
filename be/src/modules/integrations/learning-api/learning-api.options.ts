/** What the app root hands the learning-api integration. */
export interface LearningApiModuleOptions {
    /** Whether this capability is available app-wide; only an app composition root may pass `true`. */
    readonly isGlobal?: boolean
    /** The GraphQL address of learning-api. */
    readonly graphqlUrl: string
}
