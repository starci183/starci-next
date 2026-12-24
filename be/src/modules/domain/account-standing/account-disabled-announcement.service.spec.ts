import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { AccountDisabledEvent } from "@modules/events/identity"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CLOCK } from "@modules/platform/clock"
import { IDENTITY_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { AccountDisabledAnnouncementService } from "./account-disabled-announcement.service"
import { AccountStandingErrorCode } from "./errors/account-standing.error"
import { AccountDisabledAnnouncementEntity } from "./persistence/entities/account-disabled-announcement.entity"

const NOW = "2026-12-24T02:00:00.000Z"
const ACCOUNT = "11111111-1111-4111-8111-111111111111"
const UNTIL = new Date("2027-01-01T00:00:00.000Z")
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'
const DISABLED_SQL = 'SELECT * FROM "public"."be_auth_disabled_accounts"()'

/** The last announcement of the account: disabled, with this revision and this end of the ban. */
const announcedAs = (revision: number, disabledUntil: Date | null = null): AccountDisabledAnnouncementEntity =>
    Object.assign(new AccountDisabledAnnouncementEntity(), {
        accountId: ACCOUNT,
        revision,
        disabled: true,
        disabledUntil,
        announcedAt: new Date(NOW),
    })

/** A world with these disabled accounts and this last announcement of the account. */
const build = async (
    accounts: ReadonlyArray<object>,
    last: AccountDisabledAnnouncementEntity | null,
    standing: ReadonlyArray<AccountDisabledAnnouncementEntity> = [],
) => {
    const em = mockEntityManager({
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
            [DISABLED_SQL, [...accounts]],
        ],
        findOne: [AccountDisabledAnnouncementEntity, last],
        find: [AccountDisabledAnnouncementEntity, [...standing]],
        save: [AccountDisabledAnnouncementEntity, announcedAs(1)],
    })
    const bus = mock<MessageBus>()
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            AccountDisabledAnnouncementService,
            { provide: IDENTITY_ENTITY_MANAGER, useValue: fakeTransaction(em).em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: BUS, useValue: bus },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    const payloads = () => bus.publish.mock.calls.map(([event]) => AccountDisabledEvent.parse(event.payload))
    return { service: moduleRef.get(AccountDisabledAnnouncementService), payloads, logger }
}

describe("AccountDisabledAnnouncementService", () => {
    it("announces an account disabled before announcements existed", async () => {
        const { service, payloads } = await build([{ id: ACCOUNT, disabled_until: null }], null)

        await expect(service.announceAll()).resolves.toEqual({ disabled: 1, enabled: 0 })

        expect(payloads()).toEqual([{ accountId: ACCOUNT, revision: 1, disabled: true, disabledUntil: null }])
    })

    it("says nothing the second time, on the bus or in the log", async () => {
        const { service, payloads, logger } = await build(
            [{ id: ACCOUNT, disabled_until: UNTIL }],
            announcedAs(1, UNTIL),
        )

        await expect(service.announceAll()).resolves.toEqual({ disabled: 0, enabled: 0 })

        expect(payloads()).toEqual([])
        expect(logger.info).not.toHaveBeenCalled()
    })

    it("announces a ban that ends at another instant with the next revision", async () => {
        const { service, payloads } = await build([{ id: ACCOUNT, disabled_until: UNTIL }], announcedAs(3))

        await service.announceAll()

        expect(payloads()).toEqual([
            { accountId: ACCOUNT, revision: 4, disabled: true, disabledUntil: "2027-01-01T00:00:00.000Z" },
        ])
    })

    it("announces an account that stands again", async () => {
        const { service, payloads } = await build([], null, [announcedAs(1)])

        await expect(service.announceAll()).resolves.toEqual({ disabled: 0, enabled: 1 })

        expect(payloads()).toEqual([{ accountId: ACCOUNT, revision: 2, disabled: false, disabledUntil: null }])
    })

    it("refuses where the identity database is not opened, instead of announcing nothing", async () => {
        const bus = mock<MessageBus>()
        const moduleRef = await Test.createTestingModule({
            providers: [
                AccountDisabledAnnouncementService,
                { provide: CLOCK, useValue: new FakeClock(NOW) },
                { provide: BUS, useValue: bus },
                { provide: LOGGER, useValue: mock<Logger>() },
            ],
        }).compile()

        await expect(moduleRef.get(AccountDisabledAnnouncementService).announceAll()).rejects.toMatchObject({
            code: AccountStandingErrorCode.IdentityDatabaseMissing,
        })
        expect(bus.publish).not.toHaveBeenCalled()
    })
})
