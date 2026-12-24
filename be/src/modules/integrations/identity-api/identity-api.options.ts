/** What the app root hands the identity-api integration. */
export interface IdentityApiModuleOptions {
    /** Whether this capability is available app-wide; only an app composition root may pass `true`. */
    readonly isGlobal?: boolean
    /** The GraphQL address of identity-api. */
    readonly graphqlUrl: string
}
