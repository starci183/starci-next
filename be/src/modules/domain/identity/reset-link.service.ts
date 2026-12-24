import { Injectable } from "@nestjs/common"
import { IsNull, MoreThan, type EntityManager } from "typeorm"
import { digestOf } from "@modules/integrations/passport"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { IdentityEmailTokenEntity } from "./persistence/entities"

@Injectable()
/**
 * Tells whether an emailed reset link can still be spent, before the new password is typed. It spends nothing and says only yes or
 * no: a used, an expired and an unknown token answer the same, and no account is named.
 */
export class ResetLinkService {
    constructor(
        @InjectEntityManagerOf("identity") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** True while the token of the link is known, unspent and not expired. */
    async isUsable(token: string): Promise<boolean> {
        const row = await this.entityManager.findOne(IdentityEmailTokenEntity, {
            select: { id: true },
            where: {
                tokenHash: digestOf(token),
                purpose: "reset",
                usedAt: IsNull(),
                expiresAt: MoreThan(this.clock.now()),
            },
        })
        return row !== null
    }
}
