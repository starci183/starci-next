import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mockEntityManager, type MockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER, COMMERCE_ENTITY_MANAGER, CORE_ENTITY_MANAGER } from "@modules/platform/database"
import {
    CareerDisabledAccountsProjection,
    CommerceDisabledAccountsProjection,
    CoreDisabledAccountsProjection,
    type DisabledAccountsProjection,
} from "./disabled-accounts.projection"
import { DisabledAccountsProjectionEntity } from "./disabled-accounts.projection-entity"

const NOW = "2026-12-24T02:00:00.000Z"
const ACCOUNT = "11111111-1111-4111-8111-111111111111"
const EVENT_ID = "22222222-2222-4222-8222-222222222222"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'

/** Each database that holds a copy, with the binding that reads it over that database's own manager. */
const BINDINGS = [
    {
        database: "core",
        binding: CoreDisabledAccountsProjection,
        providers: (em: MockEntityManager) => [CoreDisabledAccountsProjection, { provide: CORE_ENTITY_MANAGER, useValue: em }],
    },
    {
        database: "commerce",
        binding: CommerceDisabledAccountsProjection,
        providers: (em: MockEntityManager) => [
            CommerceDisabledAccountsProjection,
            { provide: COMMERCE_ENTITY_MANAGER, useValue: em },
        ],
    },
    {
        database: "career",
        binding: CareerDisabledAccountsProjection,
        providers: (em: MockEntityManager) => [CareerDisabledAccountsProjection, { provide: CAREER_ENTITY_MANAGER, useValue: em }],
    },
] as const

type Binding = (typeof BINDINGS)[number]

const build = async ({ binding, providers }: Binding) => {
    const em = mockEntityManager({
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
    })
    fakeTransaction(em)
    const rows: Array<DisabledAccountsProjectionEntity> = []
    em.findOne.mockImplementation(() => Promise.resolve(rows.at(-1) ?? null))
    em.upsert.mockImplementation((entity: unknown, row: unknown) => {
        if (entity === DisabledAccountsProjectionEntity) rows.push(Object.assign(new DisabledAccountsProjectionEntity(), row))
        return Promise.resolve({ identifiers: [], generatedMaps: [], raw: [] })
    })
    const clock = new FakeClock(NOW)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ...providers(em),
            { provide: CLOCK, useValue: clock },
        ],
    }).compile()
    const projection: DisabledAccountsProjection = moduleRef.get(binding)
    const receive = (revision: number, disabled: boolean, disabledUntil: string | null = null) =>
        projection.recomputeAccount({
            payload: { accountId: ACCOUNT, revision, disabled, disabledUntil },
            sourceEventId: EVENT_ID,
        })
    return { projection, rows, receive }
}

describe.each(BINDINGS)("DisabledAccountsProjection in $database", (target) => {
    it("knows a disabled account, and an account never announced stands", async () => {
        const { projection, receive } = await build(target)

        await expect(projection.getIsDisabled(ACCOUNT)).resolves.toBe(false)
        await receive(1, true)
        await expect(projection.getIsDisabled(ACCOUNT)).resolves.toBe(true)
    })

    it("lets the account in again once it was enabled, even when the older announcement arrives last", async () => {
        const { projection, rows, receive } = await build(target)

        await receive(2, false)
        await receive(1, true)
        await receive(2, false)

        expect(rows).toHaveLength(1)
        await expect(projection.getIsDisabled(ACCOUNT)).resolves.toBe(false)
    })

    it.each([
        ["2026-12-24T02:00:01.000Z", true],
        ["2026-12-24T02:00:00.000Z", false],
    ])("ends a ban by itself: until %s it is %s", async (until, disabled) => {
        const { projection, receive } = await build(target)

        await receive(1, true, until)

        await expect(projection.getIsDisabled(ACCOUNT)).resolves.toBe(disabled)
    })
})
