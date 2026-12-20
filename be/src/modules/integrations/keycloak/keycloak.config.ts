/** Settings for offline JWT verification against the identity service's JWKS endpoint. */
export interface JwksVerifierOptions {
    /** Expected token issuer (`iss`). */
    readonly issuer: string
    /** Expected token audience (`aud`); the issuer when not configured. */
    readonly audience?: string
    /** Identity service JWKS document URL. */
    readonly jwksUri?: string
    /** Alternate spelling of the identity service JWKS document URL. */
    readonly jwksUrl?: string
    /** Admits `http:` JWKS addresses for cluster-internal or local development services. */
    readonly allowInsecureHttp?: boolean
}
