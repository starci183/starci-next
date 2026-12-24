import { generateKeyPairSync, sign, type JsonWebKey } from "node:crypto"
import { Test } from "@nestjs/testing"
import { attestationOf, GITHUB_OIDC_ISSUER, namesUnknownKey } from "./github-oidc.policy"

const POLICY = Symbol("github-oidc-policy")
const policy = { attestationOf, namesUnknownKey }
const build = async (): Promise<typeof policy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    return moduleRef.get<typeof policy>(POLICY)
}

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
const KEYS: ReadonlyArray<JsonWebKey> = [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" }]
const NOW = 1_800_000_000

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url")

const tokenOf = (claims: Record<string, unknown>, kid = "k1"): string => {
    const head = encode({ alg: "RS256", kid, typ: "JWT" })
    const body = encode({
        iss: GITHUB_OIDC_ISSUER,
        aud: "starci-next",
        exp: NOW + 300,
        nbf: NOW - 10,
        repository: "Hocvien/Dat-Lich",
        repository_id: "42",
        sha: "abc1234abc1234abc1234abc1234abc1234abc12",
        run_id: "100",
        run_attempt: "1",
        ...claims,
    })
    return `${head}.${body}.${sign("RSA-SHA256", Buffer.from(`${head}.${body}`), privateKey).toString("base64url")}`
}

const claimOf = (token: string, repositoryId: string | null = null) => ({
    token,
    audience: "starci-next",
    repository: "hocvien/dat-lich",
    repositoryId,
    commit: "ABC1234ABC1234ABC1234ABC1234ABC1234ABC12",
    runId: "100-1",
})

describe("attestationOf", () => {
    it("attests a run whose GitHub token names the bound repository, the commit and the run", async () => {
        const { attestationOf: verifyToken } = await build()
        expect(verifyToken(claimOf(tokenOf({})), KEYS, NOW)).toEqual({
            kind: "attested",
            repositoryId: "42",
        })
    })

    it.each([
        ["a forged signature", `${tokenOf({}).slice(0, -6)}AAAAAA`, "token"],
        ["an unknown key", tokenOf({}, "k2"), "token"],
        ["another issuer", tokenOf({ iss: "https://evil.example" }), "token"],
        ["another audience", tokenOf({ aud: "someone-else" }), "token"],
        ["an expired token", tokenOf({ exp: NOW - 600 }), "token"],
        ["a token that names no end", tokenOf({ exp: undefined }), "token"],
        ["a token whose end is not a number", tokenOf({ exp: "never" }), "token"],
        ["a token that is not valid yet", tokenOf({ nbf: NOW + 600 }), "token"],
        ["another repository", tokenOf({ repository: "other/repo" }), "repository"],
        ["another commit", tokenOf({ sha: "0".repeat(40) }), "commit"],
        ["another run", tokenOf({ run_id: "101" }), "run"],
        ["not a token", "abc", "token"],
    ])("refuses %s", (_name, token, reason) => {
        expect(attestationOf(claimOf(token), KEYS, NOW)).toEqual({ kind: "refused", reason })
    })

    it("refuses a token naming another repository id once the binding knows its id", () => {
        expect(attestationOf(claimOf(tokenOf({}), "43"), KEYS, NOW)).toEqual({
            kind: "refused",
            reason: "repository",
        })
    })
})

describe("namesUnknownKey", () => {
    it("is true only for a readable token whose key id is not among the keys", async () => {
        const { namesUnknownKey: unknown } = await build()

        expect(unknown(tokenOf({}, "k2"), KEYS)).toBe(true)
        expect(unknown(tokenOf({}), KEYS)).toBe(false)
        expect(unknown("abc", KEYS)).toBe(false)
    })
})
