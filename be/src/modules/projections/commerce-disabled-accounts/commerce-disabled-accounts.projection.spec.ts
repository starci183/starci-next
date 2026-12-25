import { Test } from "@nestjs/testing"
import { InsertResult } from "typeorm"
import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { DISABLED_ACCOUNT_ID, disabledAccountFields } from "@tests/fixtures/builders/disabled-account.builder"
import type { RecomputeDisabledAccountParams } from "@modules/events/identity"
import { CLOCK } from "@modules/platform/clock"
import { COMMERCE_ENTITY_MANAGER } from "@modules/platform/database"
import { CommerceDisabledAccountsProjection } from "./commerce-disabled-accounts.projection"
import { CommerceDisabledAccountsProjectionEntity } from "./commerce-disabled-accounts.projection-entity"

const NOW = new Date("2026-12-24T10:00:00.000Z")
const EVENT_ID = "22222222-2222-4222-8222-222222222222"
const BAN_END = "2026-12-25T10:00:00.000Z"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'

/** The third announcement of the account: disabled until the end of its ban. */
const ANNOUNCED: RecomputeDisabledAccountParams = {
    payload: { accountId: DISABLED_ACCOUNT_ID, revision: 3, disabled: true, disabledUntil: BAN_END },
    sourceEventId: EVENT_ID,
}

const rowOf = (...args: Parameters<typeof disabledAccountFields>): CommerceDisabledAccountsProjectionEntity =>
    Object.assign(new CommerceDisabledAccountsProjectionEntity(), disabledAccountFields(...args))

/** The projection over a copy that holds the given row. */
const build = async (held: CommerceDisabledAccountsProjectionEntity | null) => {
    const em = mockEntityManager({
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
        findOne: [CommerceDisabledAccountsProjectionEntity, held],
        upsert: [CommerceDisabledAccountsProjectionEntity, new InsertResult()],
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            CommerceDisabledAccountsProjection,
            { provide: COMMERCE_ENTITY_MANAGER, useValue: fakeTransaction(em).em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { projection: moduleRef.get(CommerceDisabledAccountsProjection), em }
}

describe("CommerceDisabledAccountsProjection recomputeAccount", () => {
    it.each([
        ["an account never announced", null],
        ["an older announcement", rowOf({ revision: 2, disabled: false })],
    ])("records the announcement over %s, stamped with the clock", async (_held, held) => {
        const { projection, em } = await build(held)

        await projection.recomputeAccount(ANNOUNCED)

        expect(em.upsert).toHaveBeenCalledWith(
            CommerceDisabledAccountsProjectionEntity,
            {
                accountId: DISABLED_ACCOUNT_ID,
                revision: 3,
                disabled: true,
                disabledUntil: new Date(BAN_END),
                sourceEventId: EVENT_ID,
                updatedAt: NOW,
            },
            ["accountId"],
        )
    })

    it.each([
        ["the same", 3],
        ["a later", 4],
    ])("keeps the row when it already holds %s announcement", async (_held, revision) => {
        const { projection, em } = await build(rowOf({ revision, disabled: false }))

        await projection.recomputeAccount(ANNOUNCED)

        expect(em.upsert).not.toHaveBeenCalled()
    })
})

describe("CommerceDisabledAccountsProjection getIsDisabled", () => {
    it.each([
        ["an account never announced", null, false],
        ["an account that stands again", rowOf({ disabled: false }), false],
        ["a ban without an end", rowOf(), true],
        ["a ban that ends later", rowOf({ disabledUntil: new Date(BAN_END) }), true],
        ["a ban that ends at this instant", rowOf({ disabledUntil: NOW }), false],
    ])("answers for %s", async (_standing, held, disabled) => {
        const { projection } = await build(held)

        await expect(projection.getIsDisabled(DISABLED_ACCOUNT_ID)).resolves.toBe(disabled)
    })
})
