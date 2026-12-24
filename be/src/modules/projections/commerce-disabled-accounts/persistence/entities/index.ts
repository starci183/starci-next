import { CommerceDisabledAccountsProjectionEntity } from "../../commerce-disabled-accounts.projection-entity"

/** TypeORM entity list for the `commerce-disabled-accounts` projection, kept in the `commerce` database alone. */
export const commerceDisabledAccountsEntities: ReadonlyArray<typeof CommerceDisabledAccountsProjectionEntity> = [
    CommerceDisabledAccountsProjectionEntity,
]
