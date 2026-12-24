import type { DynamicModule } from "@nestjs/common"
import { BusNotifierClient, CAREER_ERROR_KINDS, CAREER_MESSAGES, CareerModule } from "@modules/domain/career"
import {
    AiProjectCoachClient,
    BusStreakClient,
    GithubOidcClient,
    PROJECT_ERROR_KINDS,
    PROJECT_MESSAGES,
    ProjectCheckSetStoreAdapter,
    ProjectModule,
} from "@modules/domain/project"
import { RELAY_ERROR_KINDS, RELAY_MESSAGES, RelayProjectService } from "@modules/domain/relay"
import { AI_GATEWAY_ERROR_KINDS, AI_GATEWAY_MESSAGES, AiGatewayModule } from "@modules/integrations/ai-gateway"
import { OBJECT_STORAGE_ERROR_KINDS, ObjectStorageModule } from "@modules/integrations/object-storage"
import { PROBE_ERROR_KINDS, PROBE_MESSAGES, ProbeModule } from "@modules/integrations/probe"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { CareerContentProjectionModule } from "@modules/projections/career-content"
import {
    CareerEntitlementsProjection,
    CareerEntitlementsProjectionModule,
} from "@modules/projections/career-entitlements"
import { LessonCatalogProjection, LessonCatalogProjectionModule } from "@modules/projections/lesson-catalog"
import { LessonProgressProjection, LessonProgressProjectionModule } from "@modules/projections/lesson-progress"
import { PracticeSummaryProjection, PracticeSummaryProjectionModule } from "@modules/projections/practice-summary"
import { CareerDisabledAccountsProjectionModule } from "@modules/projections/career-disabled-accounts"
import type { CareerWorkerOptions } from "../career-worker.options"

/**
 * The career area of career-worker: local read-model projections (`PracticeSummaryProjection`, `LessonCatalogProjection`,
 * `CareerEntitlementsProjection`, and `CareerContentProjection`, the copy of the harness and lesson content the relay serves)
 * in DB `career`, the object storage `CareerContentProjection` reads the claim checks of those events from, experience engine, projects (their relay check results read by `RelayProjectService`), probes, and AI gateway.
 * The device relay itself (pairing, feed, labs) runs in career-api, the only app with the realtime hub its devices connect to.
 */
export const careerModules = (options: CareerWorkerOptions): Array<DynamicModule> => [
    AiGatewayModule.register({ isGlobal: true, gateway: options.aiGateway }),
    ObjectStorageModule.register({ ...options.objectStorage, isGlobal: true }),
    CareerDisabledAccountsProjectionModule.register({ isGlobal: true }),
    PracticeSummaryProjectionModule.register({ isGlobal: true }),
    LessonCatalogProjectionModule.register({ isGlobal: true }),
    CareerEntitlementsProjectionModule.register({ isGlobal: true }),
    CareerContentProjectionModule.register({ isGlobal: true }),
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
        streak: BusStreakClient,
    }),
    ProbeModule.register({ isGlobal: true, ...options.probe }),
    LessonProgressProjectionModule.register({ isGlobal: true }),
]

/** The error kind tables of the career-worker domain and integration capabilities. */
export const careerAreaErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    CAREER_ERROR_KINDS,
    PROJECT_ERROR_KINDS,
    PROBE_ERROR_KINDS,
    RELAY_ERROR_KINDS,
    AI_GATEWAY_ERROR_KINDS,
    OBJECT_STORAGE_ERROR_KINDS,
]

/** The message bundles of the career-worker domain and integration capabilities. */
export const careerAreaMessages: ReadonlyArray<MessageBundle> = [
    CAREER_MESSAGES,
    PROJECT_MESSAGES,
    PROBE_MESSAGES,
    RELAY_MESSAGES,
    AI_GATEWAY_MESSAGES,
]
