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
    UnconfiguredEntitlementClient,
} from "@modules/domain/project"
import { RELAY_ERROR_KINDS, RELAY_MESSAGES, RelayModule, RelayProjectService } from "@modules/domain/relay"
import { PROBE_ERROR_KINDS, PROBE_MESSAGES, ProbeModule } from "@modules/integrations/probe"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { LessonCatalogProjection, LessonCatalogProjectionModule } from "@modules/projections/lesson-catalog"
import { PracticeSummaryProjection, PracticeSummaryProjectionModule } from "@modules/projections/practice-summary"
import type { CareerApiOptions } from "../career-api.options"

/**
 * The career area of career-api: local read-model projections (`PracticeSummaryProjection`, `LessonCatalogProjection`) in
 * DB `career`, device relay, verified experience (publishing notifications via the bus), projects, and guarded probes.
 */
export const careerModules = (options: CareerApiOptions): Array<DynamicModule> => [
    PracticeSummaryProjectionModule.register({ isGlobal: true }),
    LessonCatalogProjectionModule.register({ isGlobal: true }),
    RelayModule.register({ isGlobal: true, ...options.relay }),
    CareerModule.register({
        isGlobal: true,
        ...options.career,
        notifier: BusNotifierClient,
        practice: PracticeSummaryProjection,
    }),
    ProjectModule.register({
        isGlobal: true,
        ...options.project,
        coach: AiProjectCoachClient,
        relay: RelayProjectService,
        lessons: LessonCatalogProjection,
        attestation: GithubOidcClient,
        checkSource: ProjectCheckSetStoreAdapter,
        entitlement: UnconfiguredEntitlementClient,
        streak: NoStreakClient,
    }),
    ProbeModule.register({ isGlobal: true, ...options.probe }),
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
