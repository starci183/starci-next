import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { disabledAccountRowOf, isDisabledAt, isNewerAnnouncement, type RecomputeDisabledAccountParams } from "@modules/events/identity"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { advisoryXactLock, InjectEntityManagerOf } from "@modules/platform/database"
import { CareerDisabledAccountsProjectionEntity } from "./career-disabled-accounts.projection-entity"

@Injectable()
/** The accounts identity announced as disabled, in the `career` database, read by career-api and career-worker: the sole writer of its table. */
export class CareerDisabledAccountsProjection {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Records an announcement, unless one with the same or a higher revision is already held. */
    async recomputeAccount(params: RecomputeDisabledAccountParams): Promise<void> {
        const { accountId, revision } = params.payload
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `disabled-account:${accountId}`)
            const held = await manager.findOne(CareerDisabledAccountsProjectionEntity, { where: { accountId } })
            if (!isNewerAnnouncement(held, revision)) return
            await manager.upsert(CareerDisabledAccountsProjectionEntity, disabledAccountRowOf(params, this.clock.now()), ["accountId"])
        })
    }

    /** True while the account is disabled; a ban with an end is over by itself at that instant. */
    async getIsDisabled(accountId: string): Promise<boolean> {
        const held = await this.entityManager.findOne(CareerDisabledAccountsProjectionEntity, { where: { accountId } })
        return isDisabledAt(held, this.clock.now())
    }
}
