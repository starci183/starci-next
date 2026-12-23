import { CAREER_ENTITIES, COMMERCE_ENTITIES, CORE_ENTITIES, IDENTITY_ENTITIES } from "@modules/platform/database/entities"

/** The schema each connection opens (`databases` of hfs.json) with the entities registered for it. */
export const ENTITY_CONNECTIONS: ReadonlyArray<readonly [string, ReadonlyArray<unknown>]> = [
    ["identity", IDENTITY_ENTITIES],
    ["commerce", COMMERCE_ENTITIES],
    ["public", CORE_ENTITIES],
    ["career", CAREER_ENTITIES],
]
