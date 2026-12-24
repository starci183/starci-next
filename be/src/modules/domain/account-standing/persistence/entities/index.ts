import { AccountDisabledAnnouncementEntity } from "./account-disabled-announcement.entity"

/** The entities of the account standing capability, named in IDENTITY_ENTITIES of platform/database/entities.ts. */
export const accountStandingEntities: ReadonlyArray<new () => object> = [AccountDisabledAnnouncementEntity]
