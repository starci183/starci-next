import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"

/** The row of one account in each database's own copy of the disabled accounts ($1 = account id). */
const COPIES_OF = sql`SELECT 'career' AS copy, revision, disabled, source_event_id FROM career.disabled_account_projections WHERE account_id = $1::uuid
UNION ALL SELECT 'commerce', revision, disabled, source_event_id FROM commerce.disabled_account_projections WHERE account_id = $1::uuid
UNION ALL SELECT 'core', revision, disabled, source_event_id FROM public.disabled_account_projections WHERE account_id = $1::uuid
ORDER BY copy`

/** One database's row of an account. */
export interface DisabledAccountCopyRow {
    readonly copy: "career" | "commerce" | "core"
    readonly revision: number
    readonly disabled: boolean
    readonly source_event_id: string
}

/** Reads the rows of one account in the career, commerce and core copies, in that order; a copy that never heard of it has none. */
export const readDisabledAccountCopies = async (
    manager: EntityManager | undefined,
    accountId: string,
): Promise<ReadonlyArray<DisabledAccountCopyRow>> =>
    (await manager?.query<Array<DisabledAccountCopyRow>>(COPIES_OF, [accountId])) ?? []
