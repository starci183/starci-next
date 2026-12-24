import { generateKeyPairSync, sign, type JsonWebKey } from "node:crypto"
import { Test } from "@nestjs/testing"
import { FakeClock, mock } from "@starci/jest-preset"
import type { Logger } from "@modules/platform/logging"
import type { GithubKeysHttp, GithubOidcVerifier } from "./github-oidc.contracts"
import { GithubOidcLogEvent } from "./github-oidc.log-events"
import { GITHUB_OIDC_ISSUER, GITHUB_OIDC_JWKS_URL } from "./github-oidc.policy"
import { createGithubOidcVerifier } from "./github-oidc.client"

const VERIFIER = Symbol("github-oidc-verifier")
const NOW = 1_800_000_000
const HOUR_MS = 3_600_000
const COMMIT = "abc1234abc1234abc1234abc1234abc1234abc12"

const first = generateKeyPairSync("rsa", { modulusLength: 2048 })
const second = generateKeyPairSync("rsa", { modulusLength: 2048 })

const jwkOf = (pair: typeof first, kid: string): JsonWebKey => ({
    ...pair.publicKey.export({ format: "jwk" }),
    kid,
    alg: "RS256",
})
const answerOf = (...keys: ReadonlyArray<JsonWebKey>) => ({ status: 200, body: { keys } })

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url")

/** A token GitHub would sign, valid for a day around NOW so only the age of the keys decides. */
const claimOf = (kid = "k1", pair = first) => {
    const head = encode({ alg: "RS256", kid, typ: "JWT" })
    const body = encode({
        iss: GITHUB_OIDC_ISSUER,
        aud: "starci-next",
        exp: NOW + 86_400,
        nbf: NOW - 10,
        repository: "learner/agent",
        repository_id: "42",
        sha: COMMIT,
        run_id: "777",
        run_attempt: "1",
    })
    const signature = sign("RSA-SHA256", Buffer.from(`${head}.${body}`), pair.privateKey).toString("base64url")
    return {
        token: `${head}.${body}.${signature}`,
        audience: "starci-next",
        repository: "learner/agent",
        repositoryId: null,
        commit: COMMIT,
        runId: "777-1",
    }
}

const ATTESTED = { kind: "attested", repositoryId: "42" }
const UNAVAILABLE = { kind: "refused", reason: "unavailable" }

const build = async () => {
    const http = mock<GithubKeysHttp>()
    http.request.mockResolvedValue(answerOf(jwkOf(first, "k1")))
    const clock = new FakeClock(new Date(NOW * 1000))
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            { provide: VERIFIER, useFactory: () => createGithubOidcVerifier({ http, clock, logger }) },
        ],
    }).compile()
    return { verifier: moduleRef.get<GithubOidcVerifier>(VERIFIER), http, clock, logger }
}

describe("createGithubOidcVerifier keys", () => {
    it("reads the keys from GitHub's own address once and keeps them for the next runs", async () => {
        const { verifier, http } = await build()

        await expect(verifier.verify(claimOf())).resolves.toEqual(ATTESTED)
        await expect(verifier.verify(claimOf())).resolves.toEqual(ATTESTED)

        expect(http.request).toHaveBeenCalledTimes(1)
        expect(http.request).toHaveBeenCalledWith(expect.objectContaining({ method: "GET", url: GITHUB_OIDC_JWKS_URL }))
    })

    it("shares one read between runs that arrive together", async () => {
        const { verifier, http } = await build()

        await Promise.all([verifier.verify(claimOf()), verifier.verify(claimOf())])

        expect(http.request).toHaveBeenCalledTimes(1)
    })

    it("refuses when the keys cannot be read, for a network failure, another status and an answer with no key", async () => {
        const { verifier, http, logger } = await build()
        http.request
            .mockRejectedValueOnce(new Error("down"))
            .mockResolvedValueOnce({ status: 503, body: undefined })
            .mockResolvedValueOnce(answerOf())

        await expect(verifier.verify(claimOf())).resolves.toEqual(UNAVAILABLE)
        await expect(verifier.verify(claimOf())).resolves.toEqual(UNAVAILABLE)
        await expect(verifier.verify(claimOf())).resolves.toEqual(UNAVAILABLE)

        expect(logger.warn).toHaveBeenCalledTimes(3)
        expect(logger.warn).toHaveBeenLastCalledWith(GithubOidcLogEvent.KeysUnavailable, { reason: "status-200" })
    })

    it("does not use keys past their hour: it reads them again, and refuses while GitHub does not answer", async () => {
        const { verifier, http, clock } = await build()
        await verifier.verify(claimOf())
        clock.advance(HOUR_MS)
        http.request.mockRejectedValueOnce(new Error("down"))

        await expect(verifier.verify(claimOf())).resolves.toEqual(UNAVAILABLE)
        await expect(verifier.verify(claimOf())).resolves.toEqual(ATTESTED)
        expect(http.request).toHaveBeenCalledTimes(3)
    })
})

describe("createGithubOidcVerifier rotation", () => {
    it("reads the keys again for an unknown key id, so a rotated key is accepted", async () => {
        const { verifier, http, clock } = await build()
        await verifier.verify(claimOf())
        clock.advance(61_000)
        http.request.mockResolvedValue(answerOf(jwkOf(first, "k1"), jwkOf(second, "k2")))

        await expect(verifier.verify(claimOf("k2", second))).resolves.toEqual(ATTESTED)
    })

    it("reads them at most once a minute for unknown key ids, so forged tokens do not make it call GitHub", async () => {
        const { verifier, http } = await build()

        await expect(verifier.verify(claimOf("forged", second))).resolves.toEqual({ kind: "refused", reason: "token" })
        await expect(verifier.verify(claimOf("forged", second))).resolves.toEqual({ kind: "refused", reason: "token" })

        expect(http.request).toHaveBeenCalledTimes(1)
    })
})
