/** What the names of reviewer accounts read takes. */
export interface GetReviewerNamesRequest {
    /** The roles the verified session asserts. */
    readonly roles: ReadonlyArray<string>
    /** The reviewer accounts asked about. */
    readonly accountIds: ReadonlyArray<string>
}
