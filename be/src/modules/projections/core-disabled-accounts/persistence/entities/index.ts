import { CoreDisabledAccountsProjectionEntity } from "../../core-disabled-accounts.projection-entity"

/** TypeORM entity list for the `core-disabled-accounts` projection, kept in the `core` database alone. */
export const coreDisabledAccountsEntities: ReadonlyArray<typeof CoreDisabledAccountsProjectionEntity> = [
    CoreDisabledAccountsProjectionEntity,
]
