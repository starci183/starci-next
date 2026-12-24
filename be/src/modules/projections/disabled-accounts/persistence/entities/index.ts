import { DisabledAccountsProjectionEntity } from "../../disabled-accounts.projection-entity"

/** TypeORM entity list for the `disabled-accounts` projection, named for each database that keeps a copy. */
export const disabledAccountsEntities: ReadonlyArray<typeof DisabledAccountsProjectionEntity> = [
    DisabledAccountsProjectionEntity,
]
