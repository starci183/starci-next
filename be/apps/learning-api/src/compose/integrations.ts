import { createPublicKey, verify, type JsonWebKey } from "node:crypto"
import type { DynamicModule } from "@nestjs/common"
import { IDENTITY_ERROR_KINDS, IDENTITY_MESSAGES, IdentityModule } from "@modules/domain/identity"
import { LivenessModule } from "@modules/domain/liveness"
import { AI_GATEWAY_ERROR_KINDS, AI_GATEWAY_MESSAGES, AiGatewayModule } from "@modules/integrations/ai-gateway"
import { OBJECT_STORAGE_ERROR_KINDS, ObjectStorageModule } from "@modules/integrations/object-storage"
import { PASSPORT_ERROR_KINDS, PassportErrorCode, type VerifyAccessToken } from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { isRecord, ok, refused } from "@modules/platform/primitives"
import type { JwksVerifierConfig } from "../learning-api.env"
import type { LearningApiOptions } from "../learning-api.options"

const JWKS_TTL_MS = 3_600_000
const JWKS_TIMEOUT_MS = 5_000
const CLOCK_SKEW_SECONDS = 30

type VerifiedPrincipal = Extract<Awaited<ReturnType<VerifyAccessToken>>, { readonly ok: true }>["value"]

const decodeBase64UrlJson = (segment: string | undefined): unknown => {
    try {
        return JSON.parse(Buffer.from(segment ?? "", "base64url").toString("utf8")) as unknown
    } catch {
        return undefined
    }
}

const audienceMatches = (aud: unknown, expected: string | undefined): boolean => {
    if (expected === undefined) return true
    return aud === expected || (Array.isArray(aud) && aud.includes(expected))
}

const verifyWithKeys = (
    token: string,
    keys: ReadonlyArray<JsonWebKey>,
    config: JwksVerifierConfig,
    nowSeconds: number,
): VerifiedPrincipal | null => {
    const [head, body, signature, extra] = token.split(".")
    if (extra !== undefined || head === undefined || body === undefined || signature === undefined) return null
    const header = decodeBase64UrlJson(head)
    const claims = decodeBase64UrlJson(body)
    if (!isRecord(header) || !isRecord(claims) || header["alg"] !== "EdDSA") return null
    const kid = typeof header["kid"] === "string" ? header["kid"] : undefined
    const key =
        kid === undefined
            ? keys.find((candidate) => candidate.kty === "OKP" && candidate.crv === "Ed25519")
            : keys.find((candidate) => candidate.kid === kid && candidate.kty === "OKP" && candidate.crv === "Ed25519")
    if (key === undefined) return null
    try {
        const valid = verify(
            null,
            Buffer.from(`${head}.${body}`),
            createPublicKey({ key, format: "jwk" }),
            Buffer.from(signature, "base64url"),
        )
        if (!valid) return null
    } catch {
        return null
    }
    const exp = Number(claims["exp"])
    const nbf = Number(claims["nbf"] ?? claims["iat"] ?? 0)
    const sub = claims["sub"]
    const role = claims["role"]
    if (
        claims["iss"] !== config.issuer ||
        !audienceMatches(claims["aud"], config.audience) ||
        !Number.isFinite(exp) ||
        !(exp + CLOCK_SKEW_SECONDS > nowSeconds) ||
        nbf - CLOCK_SKEW_SECONDS > nowSeconds ||
        typeof sub !== "string" ||
        sub.length === 0 ||
        role !== "authenticated"
    ) {
        return null
    }
    const email = typeof claims["email"] === "string" ? claims["email"] : undefined
    const sessionId = typeof claims["sid"] === "string" ? claims["sid"] : undefined
    return {
        id: sub,
        role: "authenticated",
        ...(email === undefined ? {} : { email }),
        ...(sessionId === undefined ? {} : { sessionId }),
    }
}

/**
 * Builds an offline EdDSA JWT verifier backed by identity-api's `/.well-known/jwks.json` endpoint.
 * Keys are cached in memory for one hour and refreshed on an unknown `kid`; if identity-api is unreachable,
 * the last known valid key set stays usable so learning-api never fails closed during transient network blips.
 */
export const createJwksVerifier = (config: JwksVerifierConfig): VerifyAccessToken => {
    let cachedKeys: ReadonlyArray<JsonWebKey> = []
    let fetchedAt = Number.NEGATIVE_INFINITY

    const loadKeys = async (force: boolean): Promise<ReadonlyArray<JsonWebKey>> => {
        const now = Date.now()
        if (!force && cachedKeys.length > 0 && now - fetchedAt < JWKS_TTL_MS) return cachedKeys
        try {
            const response = await fetch(config.jwksUrl, {
                method: "GET",
                headers: { accept: "application/json" },
                signal: AbortSignal.timeout(JWKS_TIMEOUT_MS),
            })
            if (!response.ok) return cachedKeys
            const document: unknown = await response.json()
            if (!isRecord(document) || !Array.isArray(document["keys"])) return cachedKeys
            const nextKeys = document["keys"].filter((entry): entry is JsonWebKey => isRecord(entry))
            if (nextKeys.length > 0) {
                cachedKeys = nextKeys
                fetchedAt = now
            }
            return cachedKeys
        } catch {
            return cachedKeys
        }
    }

    return async (token) => {
        const nowSeconds = Math.floor(Date.now() / 1000)
        const firstKeys = await loadKeys(false)
        const first = verifyWithKeys(token, firstKeys, config, nowSeconds)
        if (first !== null) return ok(first)
        const refreshedKeys = await loadKeys(true)
        const second = refreshedKeys === firstKeys ? null : verifyWithKeys(token, refreshedKeys, config, nowSeconds)
        return second !== null ? ok(second) : refused(PassportErrorCode.AccessTokenInvalid)
    }
}

/** The shared integrations of learning-api: offline JWKS verification, liveness, AI coach pool, and object storage. */
export const integrationsModules = (
    options: LearningApiOptions,
    verifyAccessToken: VerifyAccessToken,
): Array<DynamicModule> => [
    IdentityModule.register({ isGlobal: true, verifyAccessToken, verifyOnly: true }),
    LivenessModule.register({ isGlobal: true }),
    AiGatewayModule.register({ isGlobal: true, gateway: options.aiGateway }),
    ObjectStorageModule.register({ ...options.objectStorage, isGlobal: true }),
]

/** The error kind tables of learning-api's integrations. */
export const integrationsErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    IDENTITY_ERROR_KINDS,
    PASSPORT_ERROR_KINDS,
    AI_GATEWAY_ERROR_KINDS,
    OBJECT_STORAGE_ERROR_KINDS,
]

/** The message bundles of learning-api's integrations. */
export const integrationsMessages: ReadonlyArray<MessageBundle> = [IDENTITY_MESSAGES, AI_GATEWAY_MESSAGES]
