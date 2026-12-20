import { Test } from "@nestjs/testing"
import { DatabaseError, DatabaseErrorCode } from "./errors/database.error"
import { guardPool } from "./pool-guard.policy"

const POOL_GUARD_POLICY: unique symbol = Symbol("database.pool-guard")

/** The policy under test, resolved through a testing module as the unit spec standard asks. */
interface PoolGuardPolicy {
    readonly guardPool: typeof guardPool
}

const policy = async (): Promise<PoolGuardPolicy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POOL_GUARD_POLICY, useFactory: (): PoolGuardPolicy => ({ guardPool }) }],
    }).compile()
    return moduleRef.get<PoolGuardPolicy>(POOL_GUARD_POLICY)
}

type Callback = (error: unknown, ...rest: Array<unknown>) => unknown

/** A pool whose callback-form `connect` answers with the given error and client. */
const callbackPool = (error: unknown, client: unknown) => ({
    connect: (...args: Array<unknown>): unknown => {
        const [callback] = args
        if (typeof callback !== "function") return undefined
        const answer: Callback = (failure, ...rest) => Reflect.apply(callback, undefined, [failure, ...rest])
        return answer(error, client, "release")
    },
})

/** A pool whose promise-form `connect` answers with the given outcome. */
const promisePool = (outcome: () => unknown) => ({ connect: (..._args: Array<unknown>): unknown => outcome() })

const failureClassOf = (error: unknown): unknown =>
    error instanceof Error ? Reflect.get(error, "failureClass") : undefined

describe("guardPool", () => {
    it("leaves a value that is not a pool alone", async () => {
        const { guardPool: guard } = await policy()
        const notPool = { connect: "nope" }

        guard(notPool)
        guard(null)

        expect(notPool.connect).toBe("nope")
    })

    it("marks the error of a callback-form connect as transient and passes the client through", async () => {
        const { guardPool: guard } = await policy()
        const failure = new Error("connection terminated")
        const pool = callbackPool(failure, "client-1")
        guard(pool)
        const seen: Array<Array<unknown>> = []

        const returned = pool.connect((error: unknown, ...rest: Array<unknown>) => {
            seen.push([error, ...rest])
            return "handled"
        })

        expect(returned).toBe("handled")
        expect(seen).toEqual([[failure, "client-1", "release"]])
        expect(failureClassOf(failure)).toBe("transient")
    })

    it("hands a callback no error untouched and keeps a class an error already says", async () => {
        const { guardPool: guard } = await policy()
        const fine = callbackPool(null, "client-2")
        guard(fine)
        const classified = new Error("bad sql")
        Object.defineProperty(classified, "failureClass", { value: "code" })
        const failing = callbackPool(classified, undefined)
        guard(failing)
        const errors: Array<unknown> = []

        fine.connect((error: unknown) => errors.push(error))
        failing.connect((error: unknown) => errors.push(error))

        expect(errors).toEqual([null, classified])
        expect(failureClassOf(classified)).toBe("code")
    })

    it("wraps a refused promise-form connect as a retryable pool-acquire error", async () => {
        const { guardPool: guard } = await policy()
        const cause = new Error("timeout exceeded when trying to connect")
        const connect = jest.fn<Promise<unknown>, Array<unknown>>().mockRejectedValue(cause)
        const pool = { connect }
        guard(pool)

        const outcome = await Promise.resolve(pool.connect()).catch((error: unknown) => error)

        expect(outcome).toBeInstanceOf(DatabaseError)
        expect(outcome).toMatchObject({ code: DatabaseErrorCode.PoolAcquireFailed })
        expect(failureClassOf(outcome)).toBe("transient")
        expect(failureClassOf(cause)).toBe("transient")
    })

    it("returns a resolved client and a non-promise answer as the pool gave them", async () => {
        const { guardPool: guard } = await policy()
        const resolving = promisePool(() => Promise.resolve("client-3"))
        const plain = promisePool(() => "sync-client")
        guard(resolving)
        guard(plain)

        await expect(resolving.connect()).resolves.toBe("client-3")
        expect(plain.connect()).toBe("sync-client")
    })
})
