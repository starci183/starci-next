/** The database opened by the identity service (`schema: identity`). */
export const IDENTITY_CONNECTION = "identity"

/** The database opened by the commerce service (`schema: commerce`). */
export const COMMERCE_CONNECTION = "commerce"

/** The database opened by the learning/core API and the CLI (`schema: public`). */
export const CORE_CONNECTION = "core"

/** The database opened by the career/project/relay service (`schema: career`). */
export const CAREER_CONNECTION = "career"

/** All isolated database connection names declared in hfs.json. */
export const DATABASE_NAMES = [
    IDENTITY_CONNECTION,
    COMMERCE_CONNECTION,
    CORE_CONNECTION,
    CAREER_CONNECTION,
] as const

/** The database names declared in hfs.json. */
export type DatabaseName = "identity" | "commerce" | "core" | "career"

/** Narrowing guard for a declared database connection name. */
export const isDatabaseName = (value: string): value is DatabaseName =>
    (DATABASE_NAMES as ReadonlyArray<string>).includes(value)
