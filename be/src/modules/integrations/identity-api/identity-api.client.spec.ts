import { Test } from "@nestjs/testing"
import { fakeIds, mock } from "@starci/jest-preset"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import { IDS } from "@modules/platform/ids"
import { IdentityApiErrorCode } from "./errors/identity-api.error"
import { IdentityApiClient } from "./identity-api.client"
import { IDENTITY_API_OPTIONS } from "./identity-api.decorators"

const GRAPHQL_URL = "http://identity-api:3001/graphql/identity"

const build = async () => {
    const http = mock<HttpClient>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            IdentityApiClient,
            { provide: IDENTITY_API_OPTIONS, useValue: { graphqlUrl: GRAPHQL_URL } },
            { provide: HTTP_CLIENT, useValue: http },
            { provide: IDS, useValue: fakeIds("a1") },
        ],
    }).compile()
    return { client: moduleRef.get(IdentityApiClient), http }
}

const refusedWith = (code: string) => ({ status: 200, body: { data: null, errors: [{ extensions: { code } }] } })

describe("IdentityApiClient", () => {
    it("asks for the roles with the token in a header and never in the address", async () => {
        const { client, http } = await build()
        http.request.mockResolvedValue({ status: 200, body: { data: { viewerRoles: ["REVIEWER"] } } })

        await expect(client.viewerRoles("signed-token")).resolves.toEqual(["REVIEWER"])

        const sent = http.request.mock.calls[0]?.[0]
        expect(sent).toMatchObject({ method: "GET", headers: { authorization: "Bearer signed-token" } })
        expect(sent?.url.startsWith(`${GRAPHQL_URL}?query=`)).toBe(true)
        expect(sent?.url).not.toContain("signed-token")
    })

    it("answers no role for an account that holds none", async () => {
        const { client, http } = await build()
        http.request.mockResolvedValue({ status: 200, body: { data: { viewerRoles: [] } } })

        await expect(client.viewerRoles("signed-token")).resolves.toEqual([])
    })

    it.each([
        ["a disabled account", refusedWith("IDENTITY_ACCOUNT_DISABLED"), IdentityApiErrorCode.AccountDisabled],
        ["a refused token", refusedWith("IDENTITY_UNAUTHENTICATED"), IdentityApiErrorCode.Unauthenticated],
        ["any other refusal", refusedWith("HTTP_SECURITY_RATE_LIMITED"), IdentityApiErrorCode.Unavailable],
        [
            "a list that holds something else than names",
            { status: 200, body: { data: { viewerRoles: ["TEACHER", 1] } } },
            IdentityApiErrorCode.Unavailable,
        ],
        ["an empty answer", { status: 502, body: undefined }, IdentityApiErrorCode.Unavailable],
    ])("throws on %s instead of reading it as no role", async (_label, answer, code) => {
        const { client, http } = await build()
        http.request.mockResolvedValue(answer)

        await expect(client.viewerRoles("signed-token")).rejects.toThrow(code)
    })

    it("throws when identity-api cannot be reached", async () => {
        const { client, http } = await build()
        http.request.mockRejectedValue(new Error("connect ECONNREFUSED"))

        await expect(client.viewerRoles("signed-token")).rejects.toThrow(IdentityApiErrorCode.Unavailable)
    })
})
