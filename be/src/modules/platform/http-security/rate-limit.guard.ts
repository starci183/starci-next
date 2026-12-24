import { createHash } from "node:crypto"
import { applyDecorators, Injectable, SetMetadata, type CanActivate, type ExecutionContext } from "@nestjs/common"
import type { Reflector } from "@nestjs/core"
import { In, LessThanOrEqual, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectReflector } from "@modules/platform/composition"
import { eachInOrder, isRecord } from "@modules/platform/primitives"
import { HttpSecurityError, HttpSecurityErrorCode } from "./errors/http-security.error"
import { requestOf } from "./execution-request.mapper"
import { InjectHttpSecurityOptions, InjectRateWindowManagers } from "./http-security.decorators"
import type { HttpSecurityOptions } from "./http-security.options"
import { RateWindowEntity } from "./persistence/entities/rate-window.entity"

/** The rate limit tiers of a door. */
export enum RateTier {
    /** The global default tier. */
    Default = "default",
    /** The tight tier every authentication handshake and signed webhook carries. */
    Strict = "strict",
    /**
     * The liveness and readiness probes: never counted, because the window store is the app's own database and liveness must
     * answer while that database is down. The ingress routes no probe path, so only the orchestrator reaches them.
     */
    Probe = "probe",
}

/** A window of its own inside a tier, counted apart from the tier's shared window under its own limit. */
export enum RateBucket {
    /**
     * The signed provider webhooks: strict like every handshake, but in their own window, so a flood of sign-in attempts
     * never delays a payment confirmation and a provider's retries never lock learners out of sign-in.
     */
    Webhook = "webhook",
    /** The grading of a free choice for a guest: strict, in a window of its own, so a guest answering never delays a sign-in and a sign-in flood never blocks a guest. */
    GuestGrade = "guest-grade",
    /**
     * A door another service calls with the credential of a person or device it serves. All those calls come from one address, so each
     * credential has a window of its own under the tier's limit, and the address one under the much higher service limit: one noisy
     * device never locks out the others.
     */
    Forwarded = "forwarded",
}

/** Optional bucket override for a rate-limited door. */
export type OptionalRateBucket = RateBucket | undefined

/** The per-window limit of a tier, or of the bucket a door names inside it. */
const limitOf = (tier: RateTier, bucket: RateBucket | undefined, limits: HttpSecurityOptions["rateLimit"]): number => {
    if (bucket === RateBucket.Webhook) return limits.webhookLimit
    if (bucket === RateBucket.GuestGrade) return limits.strictLimit
    if (tier === RateTier.Strict) return limits.strictLimit
    return limits.defaultLimit
}

const RATE_TIER_KEY = "platform.http-security.rate-tier"
const RATE_BUCKET_KEY = "platform.http-security.rate-bucket"
/** The longest window key the table stores: the tier, the bucket, the colons and the caller address. */
const KEY_MAX = 128
/** Bounded number of expired rate-limit windows pruned per new window. */
const PRUNE_BATCH_SIZE = 100

/** The hits of a caller's window and the instant it ends. */
interface CountedWindow {
    readonly hits: number
    readonly resetAt: Date
}

const parseHitRow = (raw: unknown, fallbackResetAt: Date): CountedWindow => {
    const first: unknown = Array.isArray(raw) ? raw[0] : undefined
    if (!isRecord(first)) return { hits: Number.POSITIVE_INFINITY, resetAt: fallbackResetAt }
    const hits = typeof first["hits"] === "number" ? first["hits"] : Number.POSITIVE_INFINITY
    const resetRaw = first["resetAt"]
    const resetAt =
        resetRaw instanceof Date || typeof resetRaw === "string" ? new Date(resetRaw) : fallbackResetAt
    return { hits, resetAt }
}

/** One window a request counts in, and how many requests it admits. */
interface CountedKey {
    readonly key: string
    readonly limit: number
}

/** The digest a bearer credential is counted under, or null when the request carries none; the credential itself is never stored. */
const credentialDigestOf = (authorization: string | undefined): string | null =>
    authorization === undefined || authorization === ""
        ? null
        : createHash("sha256").update(authorization).digest("hex")

/** What `RateLimit` answers: a decorator that marks a method or a whole class. */
export type RateLimitDecorator = MethodDecorator & ClassDecorator

/** Marks a door with a rate limit tier other than the default, and optionally the bucket of its own window inside it. */
export const RateLimit = (tier: RateTier, bucket: OptionalRateBucket = undefined): RateLimitDecorator =>
    applyDecorators(
        SetMetadata(RATE_TIER_KEY, tier),
        ...(bucket === undefined ? [] : [SetMetadata(RATE_BUCKET_KEY, bucket)]),
    )

@Injectable()
/**
 * The first app guard: a fixed-window counter per caller address and tier, stamped by the Clock and kept in the app's own
 * database (the connection HttpSecurityModule names), so every replica of the service counts against the same window. A hit that opens a fresh window also prunes a bounded batch of
 * expired windows.
 */
export class RateLimitGuard implements CanActivate {
    constructor(
        @InjectReflector() private readonly reflector: Reflector,
        @InjectClock() private readonly clock: Clock,
        @InjectHttpSecurityOptions() private readonly options: HttpSecurityOptions,
        @InjectRateWindowManagers() private readonly managers: readonly [EntityManager],
    ) {}

    /** Counts the request and refuses it when the caller is over the limit of the door tier. */
    async canActivate(context: ExecutionContext): Promise<boolean> {
        const tier =
            this.reflector.getAllAndOverride<RateTier | undefined>(RATE_TIER_KEY, [
                context.getHandler(),
                context.getClass(),
            ]) ?? RateTier.Default
        // A probe door is never counted; every other door counts in each of its windows, and a window over its limit throws.
        if (tier !== RateTier.Probe) {
            const bucket = this.reflector.getAllAndOverride<RateBucket | undefined>(RATE_BUCKET_KEY, [
                context.getHandler(),
                context.getClass(),
            ])
            await eachInOrder(this.windowsOf(tier, bucket, requestOf(context)), (window) => this.admit(window))
        }
        return true
    }

    /**
     * The windows a request counts in, in order. On a credential door the credential comes first: what it sends over its own limit is
     * refused there and never uses up the window of the service that forwards it. A request without a credential counts like any other.
     */
    private windowsOf(
        tier: RateTier,
        bucket: RateBucket | undefined,
        request: ReturnType<typeof requestOf>,
    ): ReadonlyArray<CountedKey> {
        const limit = limitOf(tier, bucket, this.options.rateLimit)
        const address = request.ip ?? "unknown"
        if (bucket !== RateBucket.Forwarded) {
            const window = bucket === undefined ? tier : `${tier}:${bucket}`
            return [{ key: `${window}:${address}`, limit }]
        }
        const digest = credentialDigestOf(request.headers.authorization)
        if (digest === null) return [{ key: `${tier}:${address}`, limit }]
        return [
            { key: `${tier}:${bucket}:${digest}`, limit },
            { key: `${tier}:service:${address}`, limit: this.options.rateLimit.serviceLimit },
        ]
    }

    /** Counts the request in one window and refuses it when the window is over its limit. */
    private async admit(window: CountedKey): Promise<void> {
        const now = this.clock.now()
        const resetAt = new Date(now.getTime() + this.options.rateLimit.windowMs)
        const counted = await this.hit(window.key.slice(0, KEY_MAX), now, resetAt)
        if (counted.hits <= window.limit) return
        const retryAfterSeconds = Math.max(1, Math.ceil((counted.resetAt.getTime() - now.getTime()) / 1000))
        throw new HttpSecurityError({ code: HttpSecurityErrorCode.RateLimited, params: { retryAfterSeconds } })
    }

    /**
     * Counts one hit of the window, answers its hits and end, and prunes expired windows when it opened a fresh one. The window store is the app's own
     * database, so a store failure answers the required dependency unavailable (503), never an unhandled 500.
     */
    private async hit(key: string, now: Date, resetAt: Date): Promise<CountedWindow> {
        const [manager] = this.managers
        try {
            const inserted = await manager
                .createQueryBuilder(RateWindowEntity, "window")
                .insert()
                .into(RateWindowEntity)
                .values({ key, hits: 1, resetAt })
                .orIgnore()
                .returning(`hits, reset_at AS "resetAt"`)
                .execute()
            if (Array.isArray(inserted.raw) && inserted.raw.length > 0) {
                return await this.finishFreshWindow(inserted.raw, now, resetAt)
            }
            const reset = await manager
                .createQueryBuilder(RateWindowEntity, "window")
                .update(RateWindowEntity)
                .set({ hits: 1, resetAt })
                .where("key = :key AND reset_at <= :now", { key, now })
                .returning(`hits, reset_at AS "resetAt"`)
                .execute()
            if (Array.isArray(reset.raw) && reset.raw.length > 0) {
                return await this.finishFreshWindow(reset.raw, now, resetAt)
            }
            const incremented = await manager
                .createQueryBuilder(RateWindowEntity, "window")
                .update(RateWindowEntity)
                .set({ hits: () => "hits + 1" })
                .where("key = :key", { key })
                .returning(`hits, reset_at AS "resetAt"`)
                .execute()
            return parseHitRow(incremented.raw, resetAt)
        } catch (cause) {
            throw new HttpSecurityError({ code: HttpSecurityErrorCode.RequiredDependencyUnavailable, cause })
        }
    }

    private async finishFreshWindow(raw: unknown, now: Date, resetAt: Date): Promise<CountedWindow> {
        const counted = parseHitRow(raw, resetAt)
        if (counted.hits === 1) await this.pruneExpired(now)
        return counted
    }

    private async pruneExpired(now: Date): Promise<void> {
        const expired = await this.managers[0].find(RateWindowEntity, {
            where: { resetAt: LessThanOrEqual(now) },
            select: { key: true },
            take: PRUNE_BATCH_SIZE,
        })
        if (expired.length === 0) return
        await this.managers[0].delete(RateWindowEntity, { key: In(expired.map((row) => row.key)) })
    }
}
