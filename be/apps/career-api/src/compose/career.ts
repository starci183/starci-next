import type { DynamicModule } from "@nestjs/common"
import { BusNotifierClient, CAREER_ERROR_KINDS, CAREER_MESSAGES, CareerModule } from "@modules/domain/career"
import {
    AiProjectCoachClient,
    GithubOidcClient,
    NoStreakClient,
    PROJECT_ERROR_KINDS,
    PROJECT_MESSAGES,
    ProjectCheckSetStoreAdapter,
    ProjectModule,
} from "@modules/domain/project"
import { RELAY_ERROR_KINDS, RELAY_MESSAGES, RelayModule, RelayProjectService } from "@modules/domain/relay"
import { PROBE_ERROR_KINDS, PROBE_MESSAGES, ProbeModule } from "@modules/integrations/probe"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { CareerContentProjection, CareerContentProjectionModule } from "@modules/projections/career-content"
import {
    CareerEntitlementsProjection,
    CareerEntitlementsProjectionModule,
} from "@modules/projections/career-entitlements"
import { LessonCatalogProjection, LessonCatalogProjectionModule } from "@modules/projections/lesson-catalog"
import { LessonProgressProjection, LessonProgressProjectionModule } from "@modules/projections/lesson-progress"
import { PracticeSummaryProjection, PracticeSummaryProjectionModule } from "@modules/projections/practice-summary"
import type { CareerApiOptions } from "../career-api.options"

/**
 * The career area of career-api: local read-model projections (`PracticeSummaryProjection`, `LessonCatalogProjection`,
 * `CareerEntitlementsProjection`, which answers the relay's and the projects' entitlement questions, and `CareerContentProjection`,
 * the harness and lesson content the relay hands to paired devices) in DB `career`, device relay, verified experience (publishing notifications via the bus), projects, and guarded probes.
 */
export const careerModules = (options: CareerApiOptions): Array<DynamicModule> => [
    PracticeSummaryProjectionModule.register({ isGlobal: true }),
    LessonCatalogProjectionModule.register({ isGlobal: true }),
    CareerEntitlementsProjectionModule.register({ isGlobal: true }),
    CareerContentProjectionModule.register({ isGlobal: true }),
    RelayModule.register({
        isGlobal: true,
        ...options.relay,
        entitlement: CareerEntitlementsProjection,
        harness: CareerContentProjection,
        lessons: CareerContentProjection,
    }),
    CareerModule.register({
        isGlobal: true,
        ...options.career,
        entitlement: CareerEntitlementsProjection,
        notifier: BusNotifierClient,
        practice: PracticeSummaryProjection,
        lessons: LessonCatalogProjection,
        progress: LessonProgressProjection,
    }),
    ProjectModule.register({
        isGlobal: true,
        ...options.project,
        coach: AiProjectCoachClient,
        relay: RelayProjectService,
        lessons: LessonCatalogProjection,
        attestation: GithubOidcClient,
        checkSource: ProjectCheckSetStoreAdapter,
        entitlement: CareerEntitlementsProjection,
        streak: NoStreakClient,
    }),
    ProbeModule.register({ isGlobal: true, ...options.probe }),
    LessonProgressProjectionModule.register({ isGlobal: true }),
]

/** The error kind tables of the career area. */
export const careerAreaErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    CAREER_ERROR_KINDS,
    PROJECT_ERROR_KINDS,
    PROBE_ERROR_KINDS,
    RELAY_ERROR_KINDS,
]

/** The message bundles of the career area. */
export const careerAreaMessages: ReadonlyArray<MessageBundle> = [
    CAREER_MESSAGES,
    PROJECT_MESSAGES,
    PROBE_MESSAGES,
    RELAY_MESSAGES,
]
