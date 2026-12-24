import "reflect-metadata"
import { createHash } from "node:crypto"
import type { ExecutionContext, Type } from "@nestjs/common"
import type { Request } from "express"
import { Reflector } from "@nestjs/core"
import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import type { MockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { HttpSecurityError, HttpSecurityErrorCode } from "./errors/http-security.error"
import { HTTP_SECURITY_OPTIONS, RATE_WINDOW_MANAGERS } from "./http-security.decorators"
import type { HttpSecurityOptions } from "./http-security.options"
import { RateWindowEntity } from "./persistence/entities/rate-window.entity"
import { RateBucket, RateLimit, RateLimitGuard, RateTier } from "./rate-limit.guard"

const AT = "2026-02-03T04:05:06.000Z"
const RESET_AT = "2026-02-03T04:06:06.000Z"
const options: HttpSecurityOptions = {
    allowedOrigins: [],
    rateLimit: { windowMs: 60_000, defaultLimit: 2, strictLimit: 1, webhookLimit: 4, serviceLimit: 6 },
    webhooks: {},
}

const hitManager = (rows: ReadonlyArray<Record<string, unknown>>, expired: ReadonlyArray<RateWindowEntity> = []) => {
    const entityManager = mockEntityManager({
        find: [RateWindowEntity, expired],
        delete: [RateWindowEntity, { affected: expired.length }],
    })
    const [qb] = queueQueryBuilders(entityManager, [
        { execute: { raw: rows } },
        { execute: { raw: [] } },
        { execute: { raw: [] } },
    ])
    return { entityManager, qb }
}

const build = async (entityManager: MockEntityManager, tier?: RateTier, bucket?: RateBucket) => {
    const reflector = mock<Reflector>()
    reflector.getAllAndOverride.mockImplementation((key: unknown) =>
        key === "platform.http-security.rate-bucket" ? bucket : tier,
    )
    const moduleRef = await Test.createTestingModule({
        providers: [
            RateLimitGuard,
            { provide: Reflector, useValue: reflector },
            { provide: CLOCK, useValue: new FakeClock(AT) },
            { provide: HTTP_SECURITY_OPTIONS, useValue: options },
            { provide: RATE_WINDOW_MANAGERS, useValue: [entityManager] },
        ],
    }).compile()
    return { guard: moduleRef.get(RateLimitGuard), reflector }
}

/** An execution context of one POST from `ip` on the door; the handler and the class carry the tier metadata. */
const contextOf = (
    ip: string | undefined,
    handler = () => undefined,
    door: Type<unknown> = class Door {},
    headers: Request["headers"] = {},
) => {
    const http = mock<ReturnType<ExecutionContext["switchToHttp"]>>()
    http.getRequest.mockImplementation(() => mock<Request>({ headers, method: "POST", ip }))
    const context = mock<ExecutionContext>()
    context.switchToHttp.mockReturnValue(http)
    context.getHandler.mockReturnValue(handler)
    context.getClass.mockReturnValue(door)
    return context
}

describe("RateLimit", () => {
    it("marks a door with the tier it declares, and the guard counts it under that tier's limit", async () => {
        class Door {}
        RateLimit(RateTier.Strict)(Door)
        const { entityManager, qb } = hitManager([{ hits: 2 }])
        const { guard, reflector } = await build(entityManager, RateTier.Strict)
        const handler = () => undefined

        expect(Reflect.getMetadata("platform.http-security.rate-tier", Door)).toBe(RateTier.Strict)
        await expect(guard.canActivate(contextOf("127.0.0.1", handler, Door))).rejects.toMatchObject({
            code: HttpSecurityErrorCode.RateLimited,
        })
        expect(reflector.getAllAndOverride).toHaveBeenCalledWith("platform.http-security.rate-tier", [handler, Door])
        expect(qb?.callsOf("values")).toEqual([[{ key: "strict:127.0.0.1", hits: 1, resetAt: new Date(RESET_AT) }]])
    })
})

describe("RateLimitGuard", () => {
    it("admits a caller under the default limit of an unmarked door, counting in the shared window", async () => {
        const { entityManager, qb } = hitManager([{ hits: 2 }])
        const { guard } = await build(entityManager)

        await expect(guard.canActivate(contextOf("127.0.0.1"))).resolves.toBe(true)
        expect(qb?.callsOf("values")).toEqual([[{ key: "default:127.0.0.1", hits: 1, resetAt: new Date(RESET_AT) }]])
    })

    it("refuses a caller whose shared window is over the default limit", async () => {
        const { entityManager } = hitManager([{ hits: 3 }])
        const { guard } = await build(entityManager)

        await expect(guard.canActivate(contextOf("127.0.0.1"))).rejects.toMatchObject({
            code: HttpSecurityErrorCode.RateLimited,
        })
    })

    it("prunes the expired windows when a hit opens a fresh one", async () => {
        const expired = Object.assign(new RateWindowEntity(), { key: "default:old" })
        const { entityManager } = hitManager([{ hits: 1 }], [expired])
        const { guard } = await build(entityManager)

        await expect(guard.canActivate(contextOf("127.0.0.1"))).resolves.toBe(true)
        expect(entityManager.find).toHaveBeenCalled()
        expect(entityManager.delete).toHaveBeenCalled()
    })

    it("counts a request without an address under the unknown key", async () => {
        const { entityManager, qb } = hitManager([{ hits: 2 }])
        const { guard } = await build(entityManager)

        await expect(guard.canActivate(contextOf(undefined))).resolves.toBe(true)
        expect(qb?.callsOf("values")).toEqual([[{ key: "default:unknown", hits: 1, resetAt: new Date(RESET_AT) }]])
    })

    it("bounds the window key to the length the table stores", async () => {
        const { entityManager, qb } = hitManager([{ hits: 2 }])
        const { guard } = await build(entityManager)

        await guard.canActivate(contextOf("f".repeat(300)))

        expect(qb?.callsOf("values")).toEqual([
            [{ key: `default:${"f".repeat(120)}`, hits: 1, resetAt: new Date(RESET_AT) }],
        ])
    })
})

describe("RateLimitGuard buckets, probes and store failures", () => {
    it("counts a signed webhook in its own strict window under its own limit, apart from sign-in", async () => {
        const { entityManager, qb } = hitManager([{ hits: 4 }])
        const { guard } = await build(entityManager, RateTier.Strict, RateBucket.Webhook)

        await expect(guard.canActivate(contextOf("203.0.113.9"))).resolves.toBe(true)
        expect(qb?.callsOf("values")).toEqual([
            [{ key: "strict:webhook:203.0.113.9", hits: 1, resetAt: new Date(RESET_AT) }],
        ])
    })

    it("marks a door with its bucket beside its tier", () => {
        class Door {}
        RateLimit(RateTier.Strict, RateBucket.Webhook)(Door)

        expect(Reflect.getMetadata("platform.http-security.rate-tier", Door)).toBe(RateTier.Strict)
        expect(Reflect.getMetadata("platform.http-security.rate-bucket", Door)).toBe(RateBucket.Webhook)
    })

    it("refuses a signed webhook over the webhook limit", async () => {
        const { entityManager } = hitManager([{ hits: 5 }])
        const { guard } = await build(entityManager, RateTier.Strict, RateBucket.Webhook)

        await expect(guard.canActivate(contextOf("203.0.113.9"))).rejects.toMatchObject({
            code: HttpSecurityErrorCode.RateLimited,
        })
    })

    it("never counts a probe door, so liveness answers while the window store is down", async () => {
        const entityManager = mockEntityManager()
        const { guard } = await build(entityManager, RateTier.Probe)

        await expect(guard.canActivate(contextOf("10.0.0.2"))).resolves.toBe(true)
        expect(entityManager.createQueryBuilder).not.toHaveBeenCalled()
    })

    it("answers the required dependency unavailable when the window store fails", async () => {
        const entityManager = mockEntityManager()
        queueQueryBuilders(entityManager, [
            {
                execute: () => {
                    throw new HttpSecurityError({ code: HttpSecurityErrorCode.RequiredDependencyUnavailable })
                },
            },
        ])
        const { guard } = await build(entityManager)

        await expect(guard.canActivate(contextOf("127.0.0.1"))).rejects.toMatchObject({
            code: HttpSecurityErrorCode.RequiredDependencyUnavailable,
        })
    })

    it("refuses the request when the store answers no window", async () => {
        const { entityManager } = hitManager([])
        const { guard } = await build(entityManager)

        await expect(guard.canActivate(contextOf("127.0.0.1"))).rejects.toMatchObject({
            code: HttpSecurityErrorCode.RateLimited,
        })
    })
})

describe("RateLimitGuard retry-after", () => {
    const refusedWith = async (resetAt: string) => {
        const { entityManager } = hitManager([{ hits: 3, resetAt: new Date(resetAt) }])
        const { guard } = await build(entityManager)
        return guard.canActivate(contextOf("127.0.0.1")).catch((error: unknown) => error)
    }

    it("tells a refused caller the whole seconds until its window ends", async () => {
        const error = await refusedWith("2026-02-03T04:05:36.400Z")

        expect(error).toMatchObject({
            code: HttpSecurityErrorCode.RateLimited,
            params: { retryAfterSeconds: 31 },
        })
    })

    it("never answers less than one second, even when the window ended or ends within the instant", async () => {
        const ended = await refusedWith("2026-02-03T04:05:00.000Z")
        const instant = await refusedWith(AT)

        expect([ended, instant]).toEqual([
            expect.objectContaining({ params: { retryAfterSeconds: 1 } }),
            expect.objectContaining({ params: { retryAfterSeconds: 1 } }),
        ])
    })

    it("falls back to the window it would have opened when the store answers no window", async () => {
        const { entityManager } = hitManager([])
        const { guard } = await build(entityManager)

        await expect(guard.canActivate(contextOf("127.0.0.1"))).rejects.toMatchObject({
            params: { retryAfterSeconds: 60 },
        })
    })
})

describe("RateLimitGuard on a door other services call with a credential", () => {
    const SERVICE = "10.0.0.7"
    const digestOf = (credential: string) => createHash("sha256").update(credential).digest("hex")
    const callWith = (authorization?: string) =>
        contextOf(SERVICE, undefined, undefined, authorization === undefined ? {} : { authorization })
    /** A guard of such a door over a store that answers these hits, one statement after the other. */
    const storeOf = async (...hits: ReadonlyArray<number>) => {
        const entityManager = mockEntityManager()
        const statements = queueQueryBuilders(
            entityManager,
            hits.map((count) => ({ execute: { raw: [{ hits: count, resetAt: RESET_AT }] } })),
        )
        const { guard } = await build(entityManager, RateTier.Default, RateBucket.Forwarded)
        const keys = () =>
            statements.flatMap((statement) => statement.callsOf("values")).map(([values]) => values)
        return { guard, keys }
    }
    const windowOf = (key: string) => ({ key, hits: 1, resetAt: new Date(RESET_AT) })

    it("refuses one noisy device and still admits another through the same service", async () => {
        const { guard, keys } = await storeOf(3, 2, 5)

        await expect(guard.canActivate(callWith("Bearer noisy"))).rejects.toMatchObject({
            code: HttpSecurityErrorCode.RateLimited,
        })
        await expect(guard.canActivate(callWith("Bearer quiet"))).resolves.toBe(true)

        // The refused call of the noisy device never reached the window of the service.
        expect(keys()).toEqual([
            windowOf(`default:forwarded:${digestOf("Bearer noisy")}`),
            windowOf(`default:forwarded:${digestOf("Bearer quiet")}`),
            windowOf(`default:service:${SERVICE}`),
        ])
    })

    it("refuses a service over its own, higher ceiling", async () => {
        const { guard } = await storeOf(2, 7)

        await expect(guard.canActivate(callWith("Bearer quiet"))).rejects.toMatchObject({
            code: HttpSecurityErrorCode.RateLimited,
        })
    })

    it("counts a call without a credential by its address, under the ordinary limit", async () => {
        const { guard, keys } = await storeOf(3)

        await expect(guard.canActivate(callWith())).rejects.toMatchObject({ code: HttpSecurityErrorCode.RateLimited })
        expect(keys()).toEqual([windowOf(`default:${SERVICE}`)])
    })
})
