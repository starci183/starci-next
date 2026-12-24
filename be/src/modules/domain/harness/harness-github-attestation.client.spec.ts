import { generateKeyPairSync, sign, type JsonWebKey } from "node:crypto"
import { Test } from "@nestjs/testing"
import { FakeClock, mock } from "@starci/jest-preset"
import { GITHUB_OIDC_ISSUER } from "@modules/integrations/github-oidc"
import { CLOCK } from "@modules/platform/clock"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { HarnessGithubAttestationClient } from "./harness-github-attestation.client"
import { HARNESS_OPTIONS } from "./harness.decorators"

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
const KEYS: ReadonlyArray<JsonWebKey> = [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" }]
const NOW = 1_800_000_000
const COMMIT = "abc1234abc1234abc1234abc1234abc1234abc12"

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url")

const requestOf = (claims: Record<string, unknown> = {}) => {
    const head = encode({ alg: "RS256", kid: "k1", typ: "JWT" })
    const body = encode({
        iss: GITHUB_OIDC_ISSUER,
        aud: "starci-next",
        exp: NOW + 300,
        nbf: NOW - 10,
        repository: "learner/agent",
        repository_id: "42",
        sha: COMMIT,
        run_id: "777",
        run_attempt: "1",
        ...claims,
    })
    const signature = sign("RSA-SHA256", Buffer.from(`${head}.${body}`), privateKey).toString("base64url")
    return {
        token: `${head}.${body}.${signature}`,
        repository: "learner/agent",
        repositoryId: null,
        commit: COMMIT,
        runId: "777-1",
    }
}

const build = async (ciOidcAudience?: string) => {
    const http = mock<HttpClient>()
    http.request.mockResolvedValue({ status: 200, body: { keys: KEYS } })
    const logger = mock<Logger>()
    const harnessOptions = { ciOidcAudience }
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessGithubAttestationClient,
            { provide: HTTP_CLIENT, useValue: http },
            { provide: CLOCK, useValue: new FakeClock(new Date(NOW * 1000)) },
            { provide: LOGGER, useValue: logger },
            { provide: HARNESS_OPTIONS, useValue: harnessOptions },
        ],
    }).compile()
    return { client: moduleRef.get(HarnessGithubAttestationClient), http, logger }
}

describe("HarnessGithubAttestationClient", () => {
    it("attests a run of the bound repository whose token was issued for the harness audience", async () => {
        const { client } = await build()

        await expect(client.attest(requestOf())).resolves.toEqual({ kind: "attested", repositoryId: "42" })
    })

    it("refuses a token issued for another audience, for the fixed audience and for one the deployment names", async () => {
        const fixed = await build()
        const named = await build("https://api.example.test")

        await expect(fixed.client.attest(requestOf({ aud: "someone-else" }))).resolves.toEqual({
            kind: "refused",
            reason: "token",
        })
        await expect(named.client.attest(requestOf())).resolves.toEqual({ kind: "refused", reason: "token" })
    })

    it("refuses a genuine token of another repository, so a run of one learner never proves the build of another", async () => {
        const { client } = await build()

        await expect(client.attest(requestOf({ repository: "stranger/agent" }))).resolves.toEqual({
            kind: "refused",
            reason: "repository",
        })
    })

    it("refuses and logs when GitHub's keys cannot be read", async () => {
        const { client, http, logger } = await build()
        http.request.mockRejectedValue(new Error("down"))

        await expect(client.attest(requestOf())).resolves.toEqual({ kind: "refused", reason: "unavailable" })
        expect(logger.warn).toHaveBeenCalledWith("github_oidc.keys_unavailable", { reason: "Error" })
    })
})
