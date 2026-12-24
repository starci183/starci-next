import { accountStandingEntities } from "@modules/domain/account-standing"
import { courseEntities } from "@modules/domain/course"
import { careerEntities } from "@modules/domain/career"
import { attemptEntities } from "@modules/domain/attempt"
import { entitlementEntities } from "@modules/domain/entitlement"
import { harnessEntities } from "@modules/domain/harness"
import { identityEntities } from "@modules/domain/identity"
import { lessonEntities } from "@modules/domain/lesson"
import { mcpEntities } from "@modules/domain/mcp"
import { noteEntities } from "@modules/domain/note"
import { notificationEntities } from "@modules/domain/notification"
import { pathEntities } from "@modules/domain/path"
import { practiceEntities } from "@modules/domain/practice"
import { profileEntities } from "@modules/domain/profile"
import { projectEntities } from "@modules/domain/project"
import { purchaseEntities } from "@modules/domain/purchase"
import { relayEntities } from "@modules/domain/relay"
import { reviewEntities } from "@modules/domain/review"
import { streakEntities } from "@modules/domain/streak"
import { httpSecurityEntities } from "@modules/platform/http-security"
import { inboxEntities } from "@modules/platform/inbox"
import { careerContentEntities } from "@modules/projections/career-content"
import { careerEntitlementsEntities } from "@modules/projections/career-entitlements"
import { careerDisabledAccountsEntities } from "@modules/projections/career-disabled-accounts"
import { commerceDisabledAccountsEntities } from "@modules/projections/commerce-disabled-accounts"
import { coreDisabledAccountsEntities } from "@modules/projections/core-disabled-accounts"
import { learnerEntitlementsEntities } from "@modules/projections/learner-entitlements"
import { lessonCatalogEntities } from "@modules/projections/lesson-catalog"
import { lessonProgressEntities } from "@modules/projections/lesson-progress"
import { practiceSummaryEntities } from "@modules/projections/practice-summary"
import { profileExperienceEntities } from "@modules/projections/profile-experience"
import { relayResultsEntities } from "@modules/projections/relay-results"
import type { EntityClass } from "./database.options"

/**
 * Entity registries per isolated database connection: each capability's `<c>Entities` array (its `persistence/entities/index.ts`),
 * by name, no glob (the entity registry, slot be.platform.database.entities). Only app composition and the test world import this
 * file, from the deep path `@modules/platform/database/entities`; DatabaseModule and the database barrel never do, since the
 * capability barrels import the database capability back.
 */

/** Entities owned by the `identity` database (`schema: identity`): HTTP rate windows, identity, account standing, profile and the read model of signed experience. */
export const IDENTITY_ENTITIES: ReadonlyArray<EntityClass> = [
    ...httpSecurityEntities,
    ...identityEntities,
    ...accountStandingEntities,
    ...profileEntities,
    ...profileExperienceEntities,
]

/** Entities owned by the `commerce` database (`schema: commerce`): HTTP rate windows, inbox, purchase and entitlement persistence. */
export const COMMERCE_ENTITIES: ReadonlyArray<EntityClass> = [
    ...httpSecurityEntities,
    ...inboxEntities,
    ...commerceDisabledAccountsEntities,
    ...purchaseEntities,
    ...entitlementEntities,
]

/** Entities owned by the `core` (`learning`) database (`schema: public`): learning capabilities and HTTP/inbox persistence. */
export const CORE_ENTITIES: ReadonlyArray<EntityClass> = [
    ...httpSecurityEntities,
    ...inboxEntities,
    ...coreDisabledAccountsEntities,
    ...learnerEntitlementsEntities,
    ...relayResultsEntities,
    ...pathEntities,
    ...notificationEntities,
    ...streakEntities,
    ...lessonEntities,
    ...courseEntities,
    ...attemptEntities,
    ...reviewEntities,
    ...practiceEntities,
    ...harnessEntities,
    ...mcpEntities,
    ...noteEntities,
]

/** Entities owned by the `career` database (`schema: career`): HTTP rate windows, inbox, local projections, career, project and relay persistence. */
export const CAREER_ENTITIES: ReadonlyArray<EntityClass> = [
    ...httpSecurityEntities,
    ...inboxEntities,
    ...careerDisabledAccountsEntities,
    ...careerEntitlementsEntities,
    ...careerContentEntities,
    ...lessonCatalogEntities,
    ...lessonProgressEntities,
    ...practiceSummaryEntities,
    ...careerEntities,
    ...projectEntities,
    ...relayEntities,
]
