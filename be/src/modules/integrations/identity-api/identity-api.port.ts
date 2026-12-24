/** What another app may ask identity-api about the holder of an access token. */
export interface IdentityApiGateway {
    /** The roles the account of this access token holds now; every failure throws an IdentityApiError. */
    viewerRoles(accessToken: string): Promise<ReadonlyArray<string>>
}
