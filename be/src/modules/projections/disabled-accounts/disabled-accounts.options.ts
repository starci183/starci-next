/** The databases that hold a copy of the disabled accounts: each one whose app asks; identity's own holds the account record itself. */
export type DisabledAccountsDatabase = "core" | "commerce" | "career"

/** Options accepted by `DisabledAccountsProjectionModule.register`. */
export interface DisabledAccountsProjectionOptions {
    /** Registers the projection globally. */
    readonly isGlobal?: boolean
    /** The app's own database, which holds the copy. */
    readonly database: DisabledAccountsDatabase
}
