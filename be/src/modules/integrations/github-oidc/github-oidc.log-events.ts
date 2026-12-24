/** Structured, content-free telemetry event identities of the GitHub run check; never a token or a key. */
export enum GithubOidcLogEvent {
    /** GitHub's signing keys could not be read, so no run can be attested now; the field is the reason. */
    KeysUnavailable = "github_oidc.keys_unavailable",
}
