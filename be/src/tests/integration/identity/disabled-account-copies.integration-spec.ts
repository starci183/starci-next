import { fakeIds } from "@starci/jest-preset"
import {
    announcementOf,
    careerDownOnce,
    clockOf,
    disabledAccountCopiesWorldModule,
    disabledIn,
    transportOf,
} from "../../world/disabled-account-copies-world.options"
import { readDisabledAccountCopies } from "../../world/disabled-account-copies.sql"
import { useTestWorld } from "../../world/use-test-world"

/** An hour, to place a ban's end clearly before or after the clock's now. */
const HOUR_MS = 3_600_000

/**
 * The copies of the disabled accounts (integration): one announcement of identity reaches the career, commerce and core databases,
 * each through its own reactor and into its own table; a database that was down when it came takes it at the redelivery, and the ones
 * that already hold it change nothing.
 */
describe("the copies of the disabled accounts (integration)", () => {
    const world = useTestWorld({ modules: [disabledAccountCopiesWorldModule] })
    const ids = fakeIds("d15ab1ed")
    const announce = (accountId: string, revision: number, disabled: boolean, disabledUntil: string | null = null) =>
        announcementOf(world, ids, { accountId, revision, disabled, disabledUntil })
    const rowsOf = (accountId: string) => readDisabledAccountCopies(world.db.primary, accountId)

    it("disabled-accounts/reaches-every-database: one announcement disables the account in career, commerce and core", async () => {
        const accountId = ids.next()
        const disabled = announce(accountId, 1, true)

        await transportOf(world).publishBatch([disabled])

        await expect(disabledIn(world, accountId)).resolves.toEqual([true, true, true])
        expect((await rowsOf(accountId)).map((row) => [row.copy, row.revision, row.source_event_id])).toEqual([
            ["career", 1, disabled.id],
            ["commerce", 1, disabled.id],
            ["core", 1, disabled.id],
        ])
    })

    it("disabled-accounts/down-then-redelivered: a database that was down takes the announcement at the redelivery, once", async () => {
        const accountId = ids.next()
        const disabled = announce(accountId, 1, true)
        const othersWritten = careerDownOnce(world)

        await expect(transportOf(world).publishBatch([disabled])).rejects.toThrow()
        await othersWritten()
        expect((await rowsOf(accountId)).map((row) => row.copy)).toEqual(["commerce", "core"])

        await transportOf(world).publishBatch([disabled])

        await expect(disabledIn(world, accountId)).resolves.toEqual([true, true, true])
        expect((await rowsOf(accountId)).map((row) => [row.copy, row.revision, row.source_event_id])).toEqual([
            ["career", 1, disabled.id],
            ["commerce", 1, disabled.id],
            ["core", 1, disabled.id],
        ])
    })

    it("disabled-accounts/enabled-again: the account stands again everywhere, and a late older announcement changes nothing", async () => {
        const accountId = ids.next()

        await transportOf(world).publishBatch([announce(accountId, 1, true), announce(accountId, 2, false)])
        await transportOf(world).publishBatch([announce(accountId, 1, true)])

        await expect(disabledIn(world, accountId)).resolves.toEqual([false, false, false])
        expect((await rowsOf(accountId)).map((row) => [row.copy, row.revision, row.disabled])).toEqual([
            ["career", 2, false],
            ["commerce", 2, false],
            ["core", 2, false],
        ])
    })

    it.each([
        ["ends in an hour", HOUR_MS, true],
        ["ended an hour ago", -HOUR_MS, false],
    ])("disabled-accounts/ban-ends-by-itself: a ban that %s leaves the account disabled: %s", async (_when, fromNowMs, disabled) => {
        const accountId = ids.next()
        const disabledUntil = new Date(clockOf(world).now().getTime() + fromNowMs).toISOString()

        await transportOf(world).publishBatch([announce(accountId, 1, true, disabledUntil)])

        await expect(disabledIn(world, accountId)).resolves.toEqual([disabled, disabled, disabled])
    })
})
