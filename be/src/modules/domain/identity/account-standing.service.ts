import { Injectable, Optional } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { rolesOf } from "./account-roles.policy"
import { IdentityError, IdentityErrorCode } from "./errors/identity.error"
import type { IdentityPrincipal } from "./identity.contracts"
import { accountDoors, fullNameOf } from "./persistence/account-doors.port"

@Injectable()
/** Reads the live standing of a verified account from the identity database, or falls back to token claims in verify-only mode. */
export class AccountStandingService {
    constructor(@Optional() @InjectEntityManagerOf("identity") private readonly entityManager?: EntityManager) {}

    /** Returns the standing identity principal for a verified user id, or throws when the account is missing or disabled. */
    async standing(userId: string, tokenEmail: string | undefined): Promise<IdentityPrincipal> {
        if (this.entityManager === undefined) {
            return {
                subject: userId,
                roles: [],
                displayName: null,
                email: tokenEmail ?? null,
            }
        }
        const account = await accountDoors.userById(this.entityManager, userId)
        if (account === undefined) throw new IdentityError({ code: IdentityErrorCode.Unauthenticated })
        if (account.disabled) throw new IdentityError({ code: IdentityErrorCode.AccountDisabled })
        return {
            subject: account.id,
            roles: rolesOf(account.meta),
            displayName: fullNameOf(account.meta) ?? null,
            email: account.email ?? tokenEmail ?? null,
        }
    }
}
