/** What the app root hands the career-api integration. */
export interface CareerApiModuleOptions {
    /** Whether this capability is available app-wide; only an app composition root may pass `true`. */
    readonly isGlobal?: boolean
    /** The GraphQL address of career-api. */
    readonly graphqlUrl: string
}
