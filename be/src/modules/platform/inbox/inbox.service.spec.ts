import { IsNull } from "typeorm"
import { BATCH_ROWS } from "@modules/platform/database"
import { IdempotencyErrorCode } from "@modules/platform/idempotency"
import { Test } from "@nestjs/testing"
import type { ClientOperation } from "./inbox.port"
import { FakeClock, fakeTransaction, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CLAIM_MANAGERS } from "./inbox.decorators"
import { PostgresInbox } from "./inbox.service"
import { InboxError, InboxErrorCode } from "./errors/inbox.error"
import { requestFingerprint } from "./request-fingerprint.policy"
import { InboxClaimEntity } from "./persistence/entities/inbox-claim.entity"

const runClient = <T>(
    inbox: PostgresInbox,
    request: ClientOperation,
    manager: ReturnType<typeof mockEntityManager>,
    effect: () => Promise<T>,
): Promise<T> => fakeTransaction(manager).em.transaction((tx) => inbox.runClient(request, tx, effect))

const REQUEST = {
    principalId: "person-1",
    operation: "checkout.place",
    idempotencyKey: "key-1",
    request: { total: 2400 },
}
const OUTCOME = { kind: "ok", value: { orderId: "order-1" } }

const build = async (manager: ReturnType<typeof mockEntityManager>) => {
    const clock = new FakeClock("2026-02-03T04:05:06.000Z")
    const moduleRef = await Test.createTestingModule({
        providers: [
            PostgresInbox,
            { provide: CLAIM_MANAGERS, useValue: [manager] },
            { provide: CLOCK, useValue: clock },
        ],
    }).compile()
    return moduleRef.get(PostgresInbox)
}

describe("PostgresInbox claim", () => {
    it("answers true for the first claim, stamped with the clock", async () => {
        const manager = mockEntityManager()
        const [qb] = queueQueryBuilders(manager, [{ execute: { raw: [{ event_id: "e-1" }] } }])
        const inbox = await build(manager)

        await expect(inbox.claim("payments", "e-1")).resolves.toBe(true)
        expect(qb?.callsOf("values")).toEqual([
            [{ source: "payments", eventId: "e-1", claimedAt: new FakeClock("2026-02-03T04:05:06.000Z").now() }],
        ])
    })

    it("uses the supplied transaction manager for the claim query without reaching the configured manager", async () => {
        const configured = mockEntityManager()
        const supplied = mockEntityManager()
        queueQueryBuilders(supplied, [{ execute: { raw: [{ event_id: "e-1" }] } }])
        const tx = fakeTransaction(supplied)
        const inbox = await build(configured)

        await expect(tx.em.transaction((manager) => inbox.claim("payments", "e-1", manager))).resolves.toBe(true)

        expect(configured.createQueryBuilder).not.toHaveBeenCalled()
        expect(tx.commits).toBe(1)
    })

    it("answers false for a duplicate through the supplied manager without falling back to the configured manager", async () => {
        const configured = mockEntityManager()
        const supplied = mockEntityManager()
        queueQueryBuilders(supplied, [{ execute: { raw: [] } }])
        const inbox = await build(configured)

        await expect(inbox.claim("payments", "e-1", supplied)).resolves.toBe(false)
        expect(configured.createQueryBuilder).not.toHaveBeenCalled()
    })

    it("propagates the supplied manager query error so its transaction rolls back without root fallback", async () => {
        const failure = new InboxError({ code: InboxErrorCode.OutcomeMissing })
        const configured = mockEntityManager()
        const supplied = mockEntityManager()
        queueQueryBuilders(supplied, [
            {
                execute: () => {
                    throw failure
                },
            },
        ])
        const tx = fakeTransaction(supplied)
        const inbox = await build(configured)

        await expect(tx.em.transaction((manager) => inbox.claim("payments", "e-1", manager))).rejects.toBe(failure)

        expect(configured.createQueryBuilder).not.toHaveBeenCalled()
        expect(tx.rollbacks).toBe(1)
        expect(tx.commits).toBe(0)
    })

    it("answers false when the event was claimed before", async () => {
        const manager = mockEntityManager()
        queueQueryBuilders(manager, [{ execute: { raw: [] } }])
        const inbox = await build(manager)

        await expect(inbox.claim("payments", "e-1")).resolves.toBe(false)
    })
})

describe("PostgresInbox release", () => {
    it("deletes the claim of the event", async () => {
        const manager = mockEntityManager({ delete: [InboxClaimEntity, { affected: 1 }] })
        const inbox = await build(manager)

        await expect(inbox.release("payments", "e-1")).resolves.toBeUndefined()
        expect(manager.delete).toHaveBeenCalledWith(InboxClaimEntity, {
            source: "payments",
            eventId: "e-1",
            requestFingerprint: IsNull(),
        })
    })
})

describe("PostgresInbox runClient admission", () => {
    it("refuses a manager outside an active transaction before claiming or applying an effect", async () => {
        const inbox = await build(mockEntityManager())
        const manager = mockEntityManager()
        await expect(inbox.runClient(REQUEST, manager, () => Promise.resolve(OUTCOME))).rejects.toMatchObject({
            code: InboxErrorCode.TransactionRequired,
        })
        expect(manager.createQueryBuilder).not.toHaveBeenCalled()
    })

    it("refuses an existing incomplete claim instead of applying the effect again", async () => {
        const manager = mockEntityManager()
        queueQueryBuilders(manager, [
            { execute: { raw: [{ request_fingerprint: requestFingerprint(REQUEST.request), outcome: {}, incomplete: true }] } },
        ])
        const inbox = await build(mockEntityManager())
        let calls = 0
        await expect(
            runClient(inbox, REQUEST, manager, () => {
                calls += 1
                return Promise.resolve(OUTCOME)
            }),
        ).rejects.toMatchObject({ code: InboxErrorCode.OutcomeMissing })
        expect(calls).toBe(0)
    })
})

describe("PostgresInbox runClient persistence", () => {
    it("claims before its callback and returns the persisted outcome through the same transaction", async () => {
        const configured = mockEntityManager()
        const manager = mockEntityManager()
        const fingerprint = requestFingerprint(REQUEST.request)
        const [claimQb, saveQb] = queueQueryBuilders(manager, [
            { execute: { raw: [{ request_fingerprint: fingerprint, outcome: null }] } },
            { execute: { raw: [{ outcome: { value: OUTCOME } }] } },
        ])
        const transaction = fakeTransaction(manager)
        const inbox = await build(configured)

        const outcome = await transaction.em.transaction((tx) =>
            inbox.runClient(REQUEST, tx, () => {
                expect(transaction.em.createQueryBuilder).toHaveBeenCalledTimes(1)
                return Promise.resolve(OUTCOME)
            }),
        )

        expect(outcome).toEqual(OUTCOME)
        expect(configured.createQueryBuilder).not.toHaveBeenCalled()
        expect(claimQb?.callsOf("values")).toEqual([
            [
                {
                    source: "client:person-1:checkout.place",
                    eventId: "key-1",
                    requestFingerprint: fingerprint,
                    claimedAt: new FakeClock("2026-02-03T04:05:06.000Z").now(),
                },
            ],
        ])
        expect(saveQb?.callsOf("set")).toEqual([[{ outcome: { value: OUTCOME } }]])
        expect(transaction.commits).toBe(1)
    })
})

describe("PostgresInbox runClient replay", () => {
    it.each([OUTCOME, { kind: "refused", code: "ORDER_EMPTY_CART" }, null])(
        "replays the stored JSON outcome %p without running the callback",
        async (outcome) => {
            const manager = mockEntityManager()
            queueQueryBuilders(manager, [
                {
                    execute: {
                        raw: [
                            {
                                request_fingerprint: requestFingerprint(REQUEST.request),
                                outcome: { value: outcome },
                            },
                        ],
                    },
                },
            ])
            const inbox = await build(mockEntityManager())
            let calls = 0

            await expect(
                runClient(inbox, REQUEST, manager, () => {
                    calls += 1
                    return Promise.resolve(outcome)
                }),
            ).resolves.toEqual(outcome)

            expect(calls).toBe(0)
            expect(manager.createQueryBuilder).toHaveBeenCalledTimes(1)
        },
    )
})

describe("PostgresInbox runClient key and request validation", () => {
    it.each(["a-different-fingerprint", null])(
        "refuses a reused key carrying fingerprint %p before any callback",
        async (fingerprint) => {
            const manager = mockEntityManager()
            queueQueryBuilders(manager, [
                { execute: { raw: [{ request_fingerprint: fingerprint, outcome: { value: OUTCOME } }] } },
            ])
            const inbox = await build(mockEntityManager())
            let calls = 0

            await expect(
                runClient(inbox, REQUEST, manager, () => {
                    calls += 1
                    return Promise.resolve(OUTCOME)
                }),
            ).rejects.toMatchObject({
                code: IdempotencyErrorCode.KeyReused,
            })

            expect(calls).toBe(0)
            expect(manager.createQueryBuilder).toHaveBeenCalledTimes(1)
        },
    )

    it.each([
        { ...REQUEST, principalId: " " },
        { ...REQUEST, principalId: "a:b" },
        { ...REQUEST, operation: " " },
        { ...REQUEST, operation: "a:b" },
        { ...REQUEST, idempotencyKey: " " },
        { ...REQUEST, idempotencyKey: "a".repeat(65) },
        { ...REQUEST, request: { unsupported: undefined } },
    ])("refuses an invalid scope, key or request before querying %p", async (request) => {
        const manager = mockEntityManager()
        const inbox = await build(manager)

        await expect(runClient(inbox, request, manager, () => Promise.resolve(OUTCOME))).rejects.toMatchObject({
            code: IdempotencyErrorCode.RequestInvalid,
        })

        expect(manager.createQueryBuilder).not.toHaveBeenCalled()
    })
})

describe("PostgresInbox runClient rollback", () => {
    it("keeps the exact key and rejects a failed callback by rolling the claim back with the domain transaction", async () => {
        const manager = mockEntityManager()
        const [claimQb] = queueQueryBuilders(manager, [
            { execute: { raw: [{ request_fingerprint: requestFingerprint(REQUEST.request), outcome: null }] } },
        ])
        const transaction = fakeTransaction(manager)
        const inbox = await build(mockEntityManager())
        const failure = new InboxError({ code: InboxErrorCode.OutcomeMissing })

        await expect(
            transaction.em.transaction((tx) =>
                inbox.runClient({ ...REQUEST, idempotencyKey: " key-1 " }, tx, () => {
                    throw failure
                }),
            ),
        ).rejects.toBe(failure)

        expect(claimQb?.callsOf("values")).toEqual([
            [
                {
                    source: "client:person-1:checkout.place",
                    eventId: " key-1 ",
                    requestFingerprint: requestFingerprint(REQUEST.request),
                    claimedAt: new FakeClock("2026-02-03T04:05:06.000Z").now(),
                },
            ],
        ])
        expect(transaction.rollbacks).toBe(1)
        expect(transaction.committedWrites).toEqual([])
    })

    it("propagates a database claim failure without calling the callback", async () => {
        const manager = mockEntityManager()
        const failure = new InboxError({ code: InboxErrorCode.OutcomeMissing })
        queueQueryBuilders(manager, [
            {
                execute: () => {
                    throw failure
                },
            },
        ])
        const inbox = await build(mockEntityManager())
        let calls = 0

        await expect(
            runClient(inbox, REQUEST, manager, () => {
                calls += 1
                return Promise.resolve(OUTCOME)
            }),
        ).rejects.toBe(failure)

        expect(calls).toBe(0)
    })
})

describe("PostgresInbox runClient outcome validation", () => {
    it("refuses a non-JSON callback outcome and rolls back its claim", async () => {
        const manager = mockEntityManager()
        queueQueryBuilders(manager, [
            { execute: { raw: [{ request_fingerprint: requestFingerprint(REQUEST.request), outcome: null }] } },
        ])
        const transaction = fakeTransaction(manager)
        const inbox = await build(mockEntityManager())

        await expect(
            transaction.em.transaction((tx) => inbox.runClient(REQUEST, tx, () => Promise.resolve(undefined))),
        ).rejects.toMatchObject({
            code: InboxErrorCode.OutcomeInvalid,
            cause: { code: IdempotencyErrorCode.RequestInvalid },
        })

        expect(transaction.em.createQueryBuilder).toHaveBeenCalledTimes(1)
        expect(transaction.rollbacks).toBe(1)
    })
})

describe("PostgresInbox runClient write failures", () => {
    it("refuses missing claim and saved rows rather than committing an unrecorded result", async () => {
        for (const responses of [
            [[]],
            [[{ request_fingerprint: requestFingerprint(REQUEST.request), outcome: null }], []],
        ]) {
            const manager = mockEntityManager()
            queueQueryBuilders(
                manager,
                responses.map((raw) => ({ execute: { raw } })),
            )
            const transaction = fakeTransaction(manager)
            const inbox = await build(mockEntityManager())

            await expect(
                transaction.em.transaction((tx) => inbox.runClient(REQUEST, tx, () => Promise.resolve(OUTCOME))),
            ).rejects.toMatchObject({
                code: InboxErrorCode.OutcomeMissing,
            })

            expect(transaction.rollbacks).toBe(1)
        }
    })

    it("rolls back the claim and effect when saving the outcome fails", async () => {
        const manager = mockEntityManager()
        const failure = new InboxError({ code: InboxErrorCode.OutcomeMissing })
        queueQueryBuilders(manager, [
            { execute: { raw: [{ request_fingerprint: requestFingerprint(REQUEST.request), outcome: null }] } },
            {
                execute: () => {
                    throw failure
                },
            },
        ])
        const transaction = fakeTransaction(manager)
        const inbox = await build(mockEntityManager())

        await expect(
            transaction.em.transaction((tx) => inbox.runClient(REQUEST, tx, () => Promise.resolve(OUTCOME))),
        ).rejects.toBe(failure)

        expect(transaction.rollbacks).toBe(1)
        expect(transaction.committedWrites).toEqual([])
    })
})

describe("PostgresInbox sweepClients", () => {
    it.each([
        { ids: [], affected: 0, expected: 0 },
        { ids: ["id-1", "id-2"], affected: 2, expected: 2 },
    ])("returns the bounded deleted row count $expected through the supplied manager", async ({ ids, affected, expected }) => {
        const configured = mockEntityManager()
        const manager = mockEntityManager({ delete: [InboxClaimEntity, { affected }] })
        const [qb] = queueQueryBuilders(manager, [
            { getMany: ids.map((id) => Object.assign(new InboxClaimEntity(), { id })) },
        ])
        const inbox = await build(configured)
        const cutoff = new FakeClock("2026-01-01T00:00:00.000Z").now()

        await expect(inbox.sweepClients(cutoff, manager)).resolves.toBe(expected)

        expect(qb?.callsOf("take")).toEqual([[BATCH_ROWS]])
        expect(configured.createQueryBuilder).not.toHaveBeenCalled()
    })
})
