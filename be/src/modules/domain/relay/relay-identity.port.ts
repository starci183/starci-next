/** Credential metadata passed to a credential authenticator. */
export interface RelayCredentialMetadata {
    readonly kind: string
}

/** Authenticated principal returned by the relay credential adapter. */
export interface RelayCredentialPrincipal {
    readonly kind: "tool-token"
    readonly subject: string
    readonly workspaceId: string
}

/** Local structural mirror of the identity credential authenticator port. */
export interface RelayCredentialAuthenticator {
    authenticate(metadata: RelayCredentialMetadata, authorization: string): Promise<RelayCredentialPrincipal>
}
