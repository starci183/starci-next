import { generateKeyPairSync, sign } from "node:crypto"
import { Test } from "@nestjs/testing"
import { AUTH_ERROR_CODES } from "@starci/auth/contracts"
import { createJwksVerifier } from "./jwks-verifier.adapter"

const VERIFIER_FACTORY: unique symbol = Symbol("spec.keycloak.jwks-verifier")
const KEYS = generateKeyPairSync("rsa", { modulusLength: 2048 })
const KID = "spec-key-1"

const build = async (): Promise<typeof createJwksVerifier> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: VERIFIER_FACTORY, useValue: createJwksVerifier }],
    }).compile()
    return moduleRef.get<typeof createJwksVerifier>(VERIFIER_FACTORY)
}

const base64Url = (value: Buffer | string): string => Buffer.from(value).toString("base64url")

/** An RS256 JWT signed with the spec key over the claims given. */
const tokenOf = (claims: Readonly<Record<string, unknown>>): string => {
    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: KID }))
    const payload = base64Url(JSON.stringify(claims))
    const signature = sign("sha256", Buffer.from(`${header}.${payload}`), KEYS.privateKey)
    return `${header}.${payload}.${base64Url(signature)}`
}

/** The JWKS document of the spec key. */
const JWKS = { keys: [{ ...KEYS.publicKey.export({ format: "jwk" }), kid: KID, alg: "RS256", use: "sig" }] }
const ISSUER = "http://identity.localhost:8080/"
/** A token issued in 2023 that expires in 2100, so the verifier's own clock always reads it as live. */
const LIVE = { iat: 1_700_000_000, exp: 4_102_444_800 }

/** The url a fetch was called with. */
const urlOf = (input: string | URL | Request): string => {
    if (typeof input === "string") return input
    return input instanceof URL ? input.href : input.url
}

/** Replaces the global `fetch` the OIDC verifier calls with an identity server that answers the JWKS; the urls asked are pushed into `urls`. */
const serveJwks = (urls: Array<string>): void => {
    jest.spyOn(globalThis, "fetch").mockImplementation((input) => {
        urls.push(urlOf(input))
        return Promise.resolve(
            new Response(JSON.stringify(JWKS), { status: 200, headers: { "content-type": "application/json" } }),
        )
    })
}

describe("createJwksVerifier", () => {
    const urls: Array<string> = []

    beforeEach(() => {
        urls.splice(0)
        serveJwks(urls)
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    it("refuses a malformed token with AccessTokenInvalid", async () => {
        const create = await build()
        const verify = create(
            {
                issuer: "https://identity.example",
                jwksUri: "https://identity.example/.well-known/jwks.json",
            },
            AUTH_ERROR_CODES.AccessTokenInvalid,
        )

        await expect(verify("not-a-jwt")).resolves.toEqual({
            kind: "refused",
            code: AUTH_ERROR_CODES.AccessTokenInvalid,
        })
    })

    it("verifies a signed token against the issuer's JWKS and maps its subject, email and session", async () => {
        const create = await build()
        const verify = create({ issuer: ISSUER }, AUTH_ERROR_CODES.AccessTokenInvalid)
        const token = tokenOf({
            iss: ISSUER,
            aud: ISSUER,
            sub: "user-1",
            email: "learner@example.test",
            sid: "session-1",
            ...LIVE,
        })

        await expect(verify(token)).resolves.toEqual({
            kind: "ok",
            value: { id: "user-1", email: "learner@example.test", sessionId: "session-1", role: "authenticated" },
        })
        expect(urls).toEqual(["http://identity.localhost:8080/.well-known/jwks.json"])
    })

    it("maps a token without email or session to the subject alone, through the configured JWKS url and audience", async () => {
        const create = await build()
        const verify = create(
            { issuer: ISSUER, audience: "career-api", jwksUrl: `${ISSUER}.well-known/jwks.json` },
            AUTH_ERROR_CODES.AccessTokenInvalid,
        )
        const token = tokenOf({ iss: ISSUER, aud: "career-api", sub: "user-2", ...LIVE })

        await expect(verify(token)).resolves.toEqual({ kind: "ok", value: { id: "user-2", role: "authenticated" } })
    })

    it("refuses a token for another audience and one with an empty subject", async () => {
        const create = await build()
        const verify = create({ issuer: ISSUER }, AUTH_ERROR_CODES.AccessTokenInvalid)
        const refused = { kind: "refused", code: AUTH_ERROR_CODES.AccessTokenInvalid }

        const otherAudience = tokenOf({ iss: ISSUER, aud: "other", sub: "u", ...LIVE })
        await expect(verify(otherAudience)).resolves.toEqual(refused)
        const emptySubject = tokenOf({ iss: ISSUER, aud: ISSUER, sub: "", ...LIVE })
        await expect(verify(emptySubject)).resolves.toEqual(refused)
    })
})
