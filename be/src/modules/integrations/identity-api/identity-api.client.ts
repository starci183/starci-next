import { Injectable } from "@nestjs/common"
import type { HttpClient } from "@modules/platform/http"
import { InjectIds, type Ids } from "@modules/platform/ids"
import { isRecord } from "@modules/platform/primitives"
import { IdentityApiError, IdentityApiErrorCode } from "./errors/identity-api.error"
import { InjectIdentityApiHttp, InjectIdentityApiOptions } from "./identity-api.decorators"
import type { IdentityApiModuleOptions } from "./identity-api.options"
import type { IdentityApiGateway } from "./identity-api.port"

/** The one operation this client sends, a door of `be/contracts/identity-api/schema.graphql`. */
const VIEWER_ROLES_QUERY = "query AccountRoles { viewerRoles }"

/** How long a door waits for the answer before it says "try again". */
const TIMEOUT_MS = 5_000

/** The refusals of identity-api about the caller; anything else reads as unavailable. */
const CALLER_REFUSALS: ReadonlyMap<unknown, IdentityApiErrorCode> = new Map([
    ["IDENTITY_UNAUTHENTICATED", IdentityApiErrorCode.Unauthenticated],
    ["IDENTITY_ACCOUNT_DISABLED", IdentityApiErrorCode.AccountDisabled],
])

/** The caller refusal a GraphQL answer carries, or Unavailable. */
const refusalOf = (body: unknown): IdentityApiErrorCode => {
    const errors: unknown = isRecord(body) ? body.errors : undefined
    const first: unknown = Array.isArray(errors) ? errors[0] : undefined
    const extensions = isRecord(first) ? first.extensions : undefined
    const code = isRecord(extensions) ? extensions.code : undefined
    return CALLER_REFUSALS.get(code) ?? IdentityApiErrorCode.Unavailable
}

/** The roles a GraphQL answer carries, or null when it is not a list of names. */
const rolesIn = (body: unknown): ReadonlyArray<string> | null => {
    const data = isRecord(body) ? body.data : undefined
    const roles: unknown = isRecord(data) ? data.viewerRoles : undefined
    return Array.isArray(roles) && roles.every((role): role is string => typeof role === "string") ? roles : null
}

@Injectable()
/**
 * Asks identity-api about the holder of an access token, with that same token: it can only answer for that person. A read is a GET,
 * which owes no browser origin. Every failure throws; none reads as an empty answer.
 */
export class IdentityApiClient implements IdentityApiGateway {
    constructor(
        @InjectIdentityApiOptions() private readonly options: IdentityApiModuleOptions,
        @InjectIdentityApiHttp() private readonly http: HttpClient,
        @InjectIds() private readonly ids: Ids,
    ) {}

    /** The roles the account of this access token holds now. */
    async viewerRoles(accessToken: string): Promise<ReadonlyArray<string>> {
        const answer = await this.http
            .request({
                correlationId: this.ids.next(),
                method: "GET",
                url: `${this.options.graphqlUrl}?query=${encodeURIComponent(VIEWER_ROLES_QUERY)}`,
                // Apollo answers a GET only when a header a plain browser form cannot send is present.
                headers: { authorization: `Bearer ${accessToken}`, "apollo-require-preflight": "true" },
                timeoutMs: TIMEOUT_MS,
            })
            .catch((cause: unknown) => {
                throw new IdentityApiError({ code: IdentityApiErrorCode.Unavailable, cause })
            })
        const roles = rolesIn(answer.body)
        if (roles === null) throw new IdentityApiError({ code: refusalOf(answer.body) })
        return roles
    }
}
