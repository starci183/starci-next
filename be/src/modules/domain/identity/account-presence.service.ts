import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { callDbFunction, InjectEntityManagerOf, returnedRows, rowShape } from "@modules/platform/database"

/** One row of the door: an account that stands. */
interface LiveAccountRow {
    readonly id: string
}

const isLiveAccount: (value: unknown) => value is LiveAccountRow = rowShape({ id: "string" })

@Injectable()
/** Tells which accounts exist and are neither deleted nor banned, for a list in one call. */
export class AccountPresenceService {
    constructor(@InjectEntityManagerOf("identity") private readonly entityManager: EntityManager) {}

    /** The ids among those asked that stand; an unknown, deleted or banned account is left out. */
    async live(accountIds: ReadonlyArray<string>): Promise<ReadonlySet<string>> {
        if (accountIds.length === 0) return new Set()
        const answered = await callDbFunction(this.entityManager, "public.be_auth_live_accounts", [[...accountIds]])
        return new Set(returnedRows(answered, isLiveAccount).map((row) => row.id))
    }
}
