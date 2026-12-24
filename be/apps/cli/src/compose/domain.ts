import type { DynamicModule, Type } from "@nestjs/common"
import { AccountStandingModule } from "@modules/domain/account-standing"
import { AttemptModule } from "@modules/domain/attempt"
import { CareerModule } from "@modules/domain/career"
import {
    CourseConceptGraphSeedSet,
    CourseLabAnnouncementService,
    CourseLabFilesSeedSet,
    CourseLabSeedSet,
    CourseSeedSet,
} from "@modules/domain/course"
import { EntitlementModule } from "@modules/domain/entitlement"
import {
    HarnessBuildsSeedSet,
    HarnessDocsSeedSet,
    HarnessDoctorPacksSeedSet,
    HarnessGuidesSeedSet,
    HarnessModule,
    HarnessProbesSeedSet,
    HarnessTrapsSeedSet,
} from "@modules/domain/harness"
import { LessonModule } from "@modules/domain/lesson"
import { McpModule } from "@modules/domain/mcp"
import { NotificationModule } from "@modules/domain/notification"
import { PracticeModule } from "@modules/domain/practice"
import { ProjectCatalogSeedSet, ProjectKitSeedSet, ProjectModule, ProjectProbesSeedSet } from "@modules/domain/project"
import { PurchaseModule } from "@modules/domain/purchase"
import { ProbeModule } from "@modules/integrations/probe"
import { DataSeedModule } from "@modules/integrations/seed"
import { ReviewModule } from "@modules/domain/review"
import { StreakModule } from "@modules/domain/streak"
import {
    CareerEntitlementsProjection,
    CareerEntitlementsProjectionModule,
} from "@modules/projections/career-entitlements"
import { LessonCatalogProjection, LessonCatalogProjectionModule } from "@modules/projections/lesson-catalog"
import { LessonProgressProjection, LessonProgressProjectionModule } from "@modules/projections/lesson-progress"
import { CoreDisabledAccountsProjection, CoreDisabledAccountsProjectionModule } from "@modules/projections/core-disabled-accounts"
import { RelayResultsProjection } from "@modules/projections/relay-results"
import type { CliAppOptions } from "../cli.options"

/** The domain capabilities the command line drives: the lesson and deck imports, the seed sets of the data standard and the entitlement and streak they depend on. */
export const domainModules = (options: CliAppOptions): Array<Type<unknown> | DynamicModule> => [
    // The development grant of `cli entitlement dev-grant` is enabled only by ENTITLEMENT_DEV_GRANT.
    EntitlementModule.register({ isGlobal: true, devGrant: options.entitlement.devGrant }),
    // The purchase capability for `cli purchase`: an operator settles a held payment; no checkout starts here.
    PurchaseModule.register({ isGlobal: true, ...options.purchase }),
    LessonModule.register({ isGlobal: true }),
    PracticeModule.register({ isGlobal: true }),
    // The project capability's Premium questions are answered by the career database's own entitlement projection, as in career-api.
    CareerEntitlementsProjectionModule.register({ isGlobal: true }),
    LessonCatalogProjectionModule.register({ isGlobal: true }),
    LessonProgressProjectionModule.register({ isGlobal: true }),
    ProjectModule.register({ isGlobal: true, entitlement: CareerEntitlementsProjection }),
    ProbeModule.register({ isGlobal: true }),
    // The core database's copy of the disabled accounts, which the mcp and relay token lookups ask.
    CoreDisabledAccountsProjectionModule.register({ isGlobal: true }),
    // The mcp capability for `cli mcp reindex`: its semantic index (the embedder and the vector store the environment names) and the batch reindex.
    McpModule.register({ isGlobal: true, ...options.mcp, disabledAccounts: CoreDisabledAccountsProjection }),
    HarnessModule.register({ isGlobal: true, relay: RelayResultsProjection }),
    StreakModule.register({ isGlobal: true }),
    NotificationModule.register({ isGlobal: true }),
    ReviewModule.register({ isGlobal: true }),
    // The experience engine for `cli career`: its essentials producer reads the lessons and the proofs of the career database, and the development seed is enabled only by CAREER_DEV_SEED.
    AttemptModule.register({ isGlobal: true, relayRuns: RelayResultsProjection }),
    CareerModule.register({
        isGlobal: true,
        devSeed: options.career.devSeed,
        entitlement: CareerEntitlementsProjection,
        lessons: LessonCatalogProjection,
        progress: LessonProgressProjection,
    }),
    // The announcer of `cli account announce-disabled`, over the identity database; it refuses a run where that database is not declared.
    AccountStandingModule.register({ isGlobal: true }),
    // The seed door of the `database` store (`cli data database`): the sets a pinned seed standard fills, each written by its own capability.
    DataSeedModule.register({
        isGlobal: true,
        sets: [
            CourseLabSeedSet,
            CourseLabFilesSeedSet,
            CourseSeedSet,
            CourseConceptGraphSeedSet,
            ProjectCatalogSeedSet,
            ProjectProbesSeedSet,
            ProjectKitSeedSet,
            HarnessBuildsSeedSet,
            HarnessGuidesSeedSet,
            HarnessDocsSeedSet,
            HarnessProbesSeedSet,
            HarnessDoctorPacksSeedSet,
            HarnessTrapsSeedSet,
        ],
        // The labs an import changed are announced to career, whose relay runs them on the learner machines.
        followUps: [CourseLabAnnouncementService],
    }),
]
