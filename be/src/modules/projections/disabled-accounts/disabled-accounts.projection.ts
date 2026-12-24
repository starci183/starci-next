import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { DisabledAccountsPort } from "@modules/domain/identity"
import type { AccountDisabledPayload } from "@modules/events/identity"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { advisoryXactLock, InjectEntityManagerOf } from "@modules/platform/database"
import { DisabledAccountsProjectionEntity } from "./disabled-accounts.projection-entity"

/** Input for recording one announcement of an account. */
export interface RecomputeDisabledAccountParams {
    /** The announcement. */
    readonly payload: AccountDisabledPayload
    /** Id of the event that carried it. */
    readonly sourceEventId: string
}

/**
 * The accounts identity announced as disabled, in the app's own database: the sole writer of its `disabled_account_projections`. It only
 * says whether an account is disabled; a token somebody revoked by hand stays revoked when the account stands again. The table lives in
 * every database whose app asks the question, so each of those databases has its own binding below, injected by its name.
 */
export abstract class DisabledAccountsProjection implements DisabledAccountsPort {
    /** The shared entity manager of the database that holds this app's copy. */
    protected abstract readonly entityManager: EntityManager
    /** The clock that stamps a row and ends a ban. */
    protected abstract readonly clock: Clock

    /** Records an announcement, unless one with the same or a higher revision is already held. */
    async recomputeAccount(params: RecomputeDisabledAccountParams): Promise<void> {
        const { accountId, revision, disabled, disabledUntil } = params.payload
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `disabled-account:${accountId}`)
            const held = await manager.findOne(DisabledAccountsProjectionEntity, { where: { accountId } })
            if (held !== null && held.revision >= revision) return
            await manager.save(
                DisabledAccountsProjectionEntity,
                Object.assign(new DisabledAccountsProjectionEntity(), {
                    accountId,
                    revision,
                    disabled,
                    disabledUntil: disabledUntil === null ? null : new Date(disabledUntil),
                    sourceEventId: params.sourceEventId,
                    updatedAt: this.clock.now(),
                }),
            )
        })
    }

    /** True while the account is disabled; a ban with an end is over by itself at that instant. */
    async getIsDisabled(accountId: string): Promise<boolean> {
        const row = await this.entityManager.findOne(DisabledAccountsProjectionEntity, { where: { accountId } })
        if (!row?.disabled) return false
        return row.disabledUntil === null || row.disabledUntil.getTime() > this.clock.now().getTime()
    }
}

@Injectable()
/** The copy in the `core` database, read by learning-api, learning-worker and the cli. */
export class CoreDisabledAccountsProjection extends DisabledAccountsProjection {
    constructor(
        @InjectEntityManagerOf("core") protected readonly entityManager: EntityManager,
        @InjectClock() protected readonly clock: Clock,
    ) {
        super()
    }
}

@Injectable()
/** The copy in the `commerce` database, read by commerce-api and commerce-worker. */
export class CommerceDisabledAccountsProjection extends DisabledAccountsProjection {
    constructor(
        @InjectEntityManagerOf("commerce") protected readonly entityManager: EntityManager,
        @InjectClock() protected readonly clock: Clock,
    ) {
        super()
    }
}

@Injectable()
/** The copy in the `career` database, read by career-api and career-worker. */
export class CareerDisabledAccountsProjection extends DisabledAccountsProjection {
    constructor(
        @InjectEntityManagerOf("career") protected readonly entityManager: EntityManager,
        @InjectClock() protected readonly clock: Clock,
    ) {
        super()
    }
}
