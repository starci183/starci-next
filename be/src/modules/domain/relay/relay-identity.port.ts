/** Credential metadata passed to a credential authenticator. */
export interface RelayCredentialMetadata {
    /** Kind of credential presented, so the authenticator knows which scheme to check it against. */
    readonly kind: string
}

/** Authenticated principal returned by the relay credential adapter. */
export interface RelayCredentialPrincipal {
    /** Credential type the principal authenticated with; only tool tokens are accepted. */
    readonly kind: "tool-token"
    /** Identifier of the account the credential belongs to. */
    readonly subject: string
    /** Workspace the principal acts in, so every read is scoped to it. */
    readonly workspaceId: string
}

/** Local structural mirror of the identity credential authenticator port. */
export interface RelayCredentialAuthenticator {
    /** Checks the authorization value against the credential metadata and resolves the principal; rejects when the credential is invalid. */
    authenticate(metadata: RelayCredentialMetadata, authorization: string): Promise<RelayCredentialPrincipal>
}
