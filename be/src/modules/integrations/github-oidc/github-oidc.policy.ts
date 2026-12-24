import { createPublicKey, verify, type JsonWebKey } from "node:crypto"
import { isRecord } from "@modules/platform/primitives"
import type { GithubRunClaim, GithubRunRefusal, GithubRunVerdict } from "./github-oidc.contracts"

/** The issuer of GitHub Actions OIDC tokens. */
export const GITHUB_OIDC_ISSUER = "https://token.actions.githubusercontent.com"

/** Where GitHub publishes the keys that sign them. */
export const GITHUB_OIDC_JWKS_URL: "https://token.actions.githubusercontent.com/.well-known/jwks" = `${GITHUB_OIDC_ISSUER}/.well-known/jwks`

/** The seconds of clock skew a token's times may have. */
const SKEW_S = 60

interface ParseSuccess {
    readonly ok: true
    readonly value: unknown
}

interface ParseFailure {
    readonly ok: false
    readonly error: unknown
}

type ParseOutcome = ParseSuccess | ParseFailure

interface VerifySuccess {
    readonly ok: true
    readonly claims: Record<string, unknown>
}

interface VerifyFailure {
    readonly ok: false
    readonly error: unknown
}

type VerifyOutcome = VerifySuccess | VerifyFailure

const base64urlJson = (part: string | undefined): ParseOutcome => {
    try {
        const value: unknown = JSON.parse(Buffer.from(part ?? "", "base64url").toString("utf8"))
        return { ok: true, value }
    } catch (error) {
        return { ok: false, error }
    }
}

const refused = (reason: GithubRunRefusal): GithubRunVerdict => ({ kind: "refused", reason })

const claimText = (value: unknown): string =>
    typeof value === "string" || typeof value === "number" ? String(value) : ""

/** The parts of a token: header, claims and whether its RS256 signature verifies against one of the keys. */
const verifiedClaimsOf = (token: string, keys: ReadonlyArray<JsonWebKey>): VerifyOutcome => {
    const [head, body, signature, extra] = token.split(".")
    if (extra !== undefined || head === undefined || body === undefined || signature === undefined) {
        return { ok: false, error: "malformed" }
    }
    const headerOutcome = base64urlJson(head)
    const claimsOutcome = base64urlJson(body)
    if (!headerOutcome.ok) return headerOutcome
    if (!claimsOutcome.ok) return claimsOutcome
    const header = headerOutcome.value
    const claims = claimsOutcome.value
    if (!isRecord(header) || !isRecord(claims) || header["alg"] !== "RS256") {
        return { ok: false, error: "invalid-header" }
    }
    const key = keys.find((candidate) => candidate.kid === header["kid"] && candidate.kty === "RSA")
    if (key === undefined) return { ok: false, error: "unknown-key" }
    try {
        const ok = verify(
            "RSA-SHA256",
            Buffer.from(`${head}.${body}`),
            createPublicKey({ key, format: "jwk" }),
            Buffer.from(signature, "base64url"),
        )
        return ok ? { ok: true, claims } : { ok: false, error: "bad-signature" }
    } catch (error) {
        return { ok: false, error }
    }
}

const audienceHolds = (aud: unknown, audience: string): boolean =>
    aud === audience || (Array.isArray(aud) && aud.includes(audience))

/** Whether a token names a signing key that is not among these: GitHub may have rotated its keys since they were read. */
export const namesUnknownKey = (token: string, keys: ReadonlyArray<JsonWebKey>): boolean => {
    const header = base64urlJson(token.split(".")[0])
    if (!header.ok || !isRecord(header.value)) return false
    const kid = header.value["kid"]
    return typeof kid === "string" && !keys.some((key) => key["kid"] === kid)
}

/**
 * Whether GitHub vouches for a CI run: the OIDC token's RS256 signature verifies against GitHub's published keys, it was issued by
 * GitHub Actions for the app's audience and is within its lifetime (a token that names no end is refused), and it names the bound
 * repository (and its id, once known), the commit and the run (`<run_id>-<run_attempt>`) of the document. Anything else is refused.
 */
export const attestationOf = (
    claim: GithubRunClaim,
    keys: ReadonlyArray<JsonWebKey>,
    nowS: number,
): GithubRunVerdict => {
    const verified = verifiedClaimsOf(claim.token, keys)
    if (!verified.ok) return refused("token")
    const { claims } = verified
    const exp = claims["exp"]
    const nbf = claims["nbf"] ?? claims["iat"]
    if (
        claims["iss"] !== GITHUB_OIDC_ISSUER ||
        !audienceHolds(claims["aud"], claim.audience) ||
        typeof exp !== "number" ||
        typeof nbf !== "number" ||
        exp + SKEW_S <= nowS ||
        nbf - SKEW_S > nowS
    ) {
        return refused("token")
    }
    const repository = claimText(claims["repository"])
    const repositoryId = claimText(claims["repository_id"])
    if (repository.toLowerCase() !== claim.repository.toLowerCase() || repositoryId === "") {
        return refused("repository")
    }
    if (claim.repositoryId !== null && repositoryId !== claim.repositoryId) return refused("repository")
    if (claimText(claims["sha"]).toLowerCase() !== claim.commit.toLowerCase()) return refused("commit")
    if (`${claimText(claims["run_id"])}-${claimText(claims["run_attempt"])}` !== claim.runId) return refused("run")
    return { kind: "attested", repositoryId }
}
