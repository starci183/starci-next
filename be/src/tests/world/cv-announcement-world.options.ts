import type { ModuleFactory } from "@starci/test-world"
import { CareerProjectionsMessageModule } from "@features/reactors/career-projections"
import { LessonProgressMessageModule } from "@features/reactors/lesson-progress"
import { ProfileExperienceMessageModule } from "@features/reactors/profile-experience"
import { AttemptModule } from "@modules/domain/attempt"
import { CareerModule } from "@modules/domain/career"
import { EntitlementModule } from "@modules/domain/entitlement"
import { LessonModule } from "@modules/domain/lesson"
import { AppBusModule } from "@modules/integrations/bus"
import { CqrsModule } from "@modules/platform/cqrs"
import { CAREER_ENTITY_MANAGER, CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { CareerContentProjectionModule } from "@modules/projections/career-content"
import { CareerEntitlementsProjection, CareerEntitlementsProjectionModule } from "@modules/projections/career-entitlements"
import { LessonCatalogProjection, LessonCatalogProjectionModule } from "@modules/projections/lesson-catalog"
import { LessonProgressProjection, LessonProgressProjectionModule } from "@modules/projections/lesson-progress"
import { PracticeSummaryProjectionModule } from "@modules/projections/practice-summary"
import { ProfileExperienceProjectionModule } from "@modules/projections/profile-experience"
import { RelayResultsProjection, RelayResultsProjectionModule } from "@modules/projections/relay-results"
import type { AnnouncementWorld } from "./announcement-world.options"
import { objectStorageModules } from "./object-storage-world.options"
import { RedeliveringTransport } from "./project-streak-world.options"

/** Long enough that the relay never polls by itself inside a spec: a spec drains the outbox when it wants to. */
const NO_POLL_MS = 3_600_000

/** The career engine as career-worker composes it: every source is a copy in the career database. */
const careerEngine: ReadonlyArray<ModuleFactory> = [
    () => CareerEntitlementsProjectionModule.register({ isGlobal: true }),
    () => LessonCatalogProjectionModule.register({ isGlobal: true }),
    () => LessonProgressProjectionModule.register({ isGlobal: true }),
    () =>
        CareerModule.register({
            isGlobal: true,
            entitlement: CareerEntitlementsProjection,
            lessons: LessonCatalogProjection,
            progress: LessonProgressProjection,
        }),
]

/** Learning's lessons and proofs on their way to the copies and the Essentials items of the career database. */
export const lessonAnnouncementWorld = (): AnnouncementWorld => {
    const transport = new RedeliveringTransport()
    return {
        transport,
        modules: [
            ...objectStorageModules,
            () => CqrsModule.register({ isGlobal: true }),
            () =>
                AppBusModule.register({
                    isGlobal: true,
                    outboxOnly: false,
                    schema: "public",
                    connection: CORE_ENTITY_MANAGER,
                    adapter: { kind: "custom", transport },
                    pollIntervalMs: NO_POLL_MS,
                }),
            ...careerEngine,
            () => EntitlementModule.register({ isGlobal: true }),
            () => LessonModule.register({ isGlobal: true }),
            () => RelayResultsProjectionModule.register({ isGlobal: true }),
            () => AttemptModule.register({ isGlobal: true, relayRuns: RelayResultsProjection }),
            () => PracticeSummaryProjectionModule.register({ isGlobal: true }),
            () => CareerContentProjectionModule.register({ isGlobal: true }),
            () => ({ module: CareerProjectionsMessageModule }),
            () => ({ module: LessonProgressMessageModule }),
        ],
    }
}

/** Career's signed items on their way to the public CV of the identity database. */
export const experienceAnnouncementWorld = (): AnnouncementWorld => {
    const transport = new RedeliveringTransport()
    return {
        transport,
        modules: [
            () => CqrsModule.register({ isGlobal: true }),
            () =>
                AppBusModule.register({
                    isGlobal: true,
                    outboxOnly: false,
                    schema: "career",
                    connection: CAREER_ENTITY_MANAGER,
                    adapter: { kind: "custom", transport },
                    pollIntervalMs: NO_POLL_MS,
                }),
            ...careerEngine,
            () => ProfileExperienceProjectionModule.register({ isGlobal: true }),
            () => ({ module: ProfileExperienceMessageModule }),
        ],
    }
}
