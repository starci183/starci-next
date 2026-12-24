/** Why GitHub does not vouch for a run: its keys could not be read, the token is not one it signed for this app, or the token names something else. */
export type GithubRunRefusal = "unavailable" | "token" | "repository" | "commit" | "run"

/** A CI run to be attested: its token and what that must name. */
export interface GithubRun {
    /** The token the run sent. */
    readonly token: string
    /** The bound repository, `owner/name`. */
    readonly repository: string
    /** GitHub's id of the bound repository, or null before the first attested run. */
    readonly repositoryId: string | null
    /** The full commit the run tested. */
    readonly commit: string
    /** The run and its attempt, `<run_id>-<run_attempt>`. */
    readonly runId: string
}

/** What a GitHub Actions OIDC token must say for a CI run to be attested. */
export interface GithubRunClaim extends GithubRun {
    /** The audience the token must have been issued for. */
    readonly audience: string
}

/** A run GitHub vouches for. */
export interface GithubRunAttested {
    /** Discriminator. */
    readonly kind: "attested"
    /** The repository id the token names. */
    readonly repositoryId: string
}

/** A run GitHub does not vouch for. */
export interface GithubRunRefused {
    /** Discriminator. */
    readonly kind: "refused"
    /** Why. */
    readonly reason: GithubRunRefusal
}

/** Whether GitHub vouches for a run. */
export type GithubRunVerdict = GithubRunAttested | GithubRunRefused

/** The request that reads GitHub's signing keys. */
export interface GithubKeysRequest {
    /** Correlation id of the fetch. */
    readonly correlationId: string
    /** The keys are only ever read. */
    readonly method: "GET"
    /** The address of the keys. */
    readonly url: string
    /** The longest wait in milliseconds. */
    readonly timeoutMs: number
}

/** The answer to that request. */
export interface GithubKeysResponse {
    /** The HTTP status. */
    readonly status: number
    /** The parsed body, not trusted before it is checked. */
    readonly body: unknown
}

/** The part of the HTTP client the verifier needs. */
export interface GithubKeysHttp {
    /** Sends the request. */
    request(request: GithubKeysRequest): Promise<GithubKeysResponse>
}

/** Checks a CI run against the OIDC token GitHub Actions gave it. */
export interface GithubOidcVerifier {
    /** Answers whether GitHub vouches for the run; it never throws, and a check it cannot make is `unavailable`. */
    verify(run: GithubRun): Promise<GithubRunVerdict>
}
