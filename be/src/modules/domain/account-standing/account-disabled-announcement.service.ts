import { Injectable, Optional } from "@nestjs/common"
import { In, Not, type EntityManager } from "typeorm"
import { AccountDisabledEvent } from "@modules/events/identity"
import { InjectClock, type Clock } from "@modules/platform/clock"
import {
    advisoryXactLock,
    callDbFunction,
    InjectEntityManagerOf,
    LIST_ROWS_MAX,
    returnedRows,
    rowShape,
} from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { AccountStandingLogEvent } from "./account-standing.log-events"
import { AccountStandingError, AccountStandingErrorCode } from "./errors/account-standing.error"
import { AccountDisabledAnnouncementEntity } from "./persistence/entities/account-disabled-announcement.entity"

/** One announcer at a time: the next one reads what this one committed. */
const ANNOUNCE_LOCK = "account-disabled-announcements"

/** One row of the door: a disabled account and when its ban ends by itself. */
interface DisabledAccountRow {
    readonly id: string
    readonly disabled_until: Date | null
}

const isDisabledAccount: (value: unknown) => value is DisabledAccountRow = rowShape({
    id: "string",
    disabled_until: "date?",
})

/** What one run announced. */
export interface AccountDisabledAnnouncementReport {
    /** Accounts disabled, or disabled until another instant, since the last run. */
    readonly disabled: number
    /** Accounts that stand again. */
    readonly enabled: number
}

@Injectable()
/**
 * Tells the services that only verify tokens which accounts are disabled, as `identity.account-disabled`. Nothing in the app disables an
 * account (an operator does, in the database), so this compares the accounts with what it last announced: a second run says nothing, and
 * the first one announces every account disabled today. Each announcement of an account has a higher revision. An app that does not
 * open the identity database (the cli without `IDENTITY_DB_URL`) has nothing to compare, and a run there is refused.
 */
export class AccountDisabledAnnouncementService {
    constructor(
        @InjectClock() private readonly clock: Clock,
        @InjectLogger() private readonly logger: Logger,
        @InjectEventBus() private readonly bus: MessageBus,
        @Optional() @InjectEntityManagerOf("identity") private readonly entityManager?: EntityManager,
    ) {}

    /** Announces every account whose standing changed since the last run, all in one transaction. */
    async announceAll(): Promise<AccountDisabledAnnouncementReport> {
        if (this.entityManager === undefined)
            throw new AccountStandingError({ code: AccountStandingErrorCode.IdentityDatabaseMissing })
        const report = await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, ANNOUNCE_LOCK)
            const answered = await callDbFunction(manager, "public.be_auth_disabled_accounts", [])
            const accounts = returnedRows(answered, isDisabledAccount)
            let disabled = 0
            await eachInOrder(accounts, async (account) => {
                if (await this.announceDisabled(manager, account)) disabled += 1
            })
            const standing = await manager.find(AccountDisabledAnnouncementEntity, {
                where: { disabled: true, accountId: Not(In(accounts.map((account) => account.id))) },
                order: { announcedAt: "ASC" },
                take: LIST_ROWS_MAX,
            })
            await eachInOrder(standing, (row) => this.publish(manager, row.accountId, row.revision + 1, false, null))
            return { disabled, enabled: standing.length }
        })
        // A scheduled run every few minutes: it speaks only when something changed.
        if (report.disabled + report.enabled > 0) this.logger.info(AccountStandingLogEvent.Announced, { ...report })
        return report
    }

    /** Announces a disabled account when it is not what was last announced; answers whether it was news. */
    private async announceDisabled(manager: EntityManager, account: DisabledAccountRow): Promise<boolean> {
        const last = await manager.findOne(AccountDisabledAnnouncementEntity, { where: { accountId: account.id } })
        const until = account.disabled_until
        if (last?.disabled === true && (last.disabledUntil?.getTime() ?? null) === (until?.getTime() ?? null)) return false
        await this.publish(manager, account.id, (last?.revision ?? 0) + 1, true, until)
        return true
    }

    /** Remembers an announcement and writes its event, both in the transaction given. */
    private async publish(
        manager: EntityManager,
        accountId: string,
        revision: number,
        disabled: boolean,
        disabledUntil: Date | null,
    ): Promise<void> {
        await manager.save(
            AccountDisabledAnnouncementEntity,
            Object.assign(new AccountDisabledAnnouncementEntity(), {
                accountId,
                revision,
                disabled,
                disabledUntil,
                announcedAt: this.clock.now(),
            }),
        )
        const dedupeKey = `account-disabled:${accountId}:${revision}`
        const event = AccountDisabledEvent.create(
            { accountId, revision, disabled, disabledUntil: disabledUntil?.toISOString() ?? null },
            dedupeKey,
        )
        await this.bus.publish(event, manager, dedupeKey)
    }
}
