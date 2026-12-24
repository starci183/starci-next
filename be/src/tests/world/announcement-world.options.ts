import { Module, type DynamicModule } from "@nestjs/common"
import { mock } from "@starci/jest-preset"
import type { ModuleFactory } from "@starci/test-world"
import { HarnessExperienceMessageModule } from "@features/reactors/harness-experience"
import { RelayResultsMessageModule } from "@features/reactors/relay-results"
import { AttemptModule } from "@modules/domain/attempt"
import { CareerModule } from "@modules/domain/career"
import { EntitlementModule } from "@modules/domain/entitlement"
import { HarnessModule } from "@modules/domain/harness"
import { LessonModule } from "@modules/domain/lesson"
import { RelayRunAnnouncementService } from "@modules/domain/relay"
import { AppBusModule } from "@modules/integrations/bus"
import { CqrsModule } from "@modules/platform/cqrs"
import { CAREER_ENTITY_MANAGER, CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import { RelayResultsProjection, RelayResultsProjectionModule } from "@modules/projections/relay-results"
import { WorldCareerEntitlement, WorldCareerEssentials } from "./career-world.options"
import { RedeliveringTransport } from "./project-streak-world.options"

/** Long enough that the relay never polls by itself inside a spec: a spec drains the outbox when it wants to. */
const NO_POLL_MS = 3_600_000

/** One world of an announcement: the transport between the two services and the modules to boot. */
export interface AnnouncementWorld {
    /** The transport, which can deliver everything once more. */
    readonly transport: RedeliveringTransport
    /** The announcing service, the real outbox and inbox, and the consumers of the other service. */
    readonly modules: ReadonlyArray<ModuleFactory>
}

@Module({ providers: [RelayRunAnnouncementService], exports: [RelayRunAnnouncementService] })
/** The career side: the announcer alone, as the command line composes it. */
export class WorldRelayRunsModule {}

/** Career's stored relay results on their way to learning's own copy. */
export const relayAnnouncementWorld = (): AnnouncementWorld => {
    const transport = new RedeliveringTransport()
    return {
        transport,
        modules: [
            () => CqrsModule.register({ isGlobal: true }),
            () =>
                AppBusModule.register({
                    isGlobal: true,
                    schema: "career",
                    connection: CAREER_ENTITY_MANAGER,
                    adapter: { kind: "custom", transport },
                    pollIntervalMs: NO_POLL_MS,
                }),
            () => RelayResultsProjectionModule.register({ isGlobal: true }),
            () => ({ module: WorldRelayRunsModule }),
            () => RelayResultsMessageModule.register({}),
        ],
    }
}

/** The network edge of GitHub's keys: the world records no CI run, so its double answers nothing. */
class HttpEdgeModule {}
const edgeModule = (): DynamicModule => ({
    module: HttpEdgeModule,
    global: true,
    providers: [{ provide: HTTP_CLIENT, useFactory: (): HttpClient => mock<HttpClient>() }],
    exports: [HTTP_CLIENT],
})

/** Learning's stored proof of harness builds on its way to the experience engine of career. */
export const provedAnnouncementWorld = (): AnnouncementWorld => {
    const transport = new RedeliveringTransport()
    return {
        transport,
        modules: [
            () => CqrsModule.register({ isGlobal: true }),
            edgeModule,
            () =>
                AppBusModule.register({
                    isGlobal: true,
                    schema: "public",
                    connection: CORE_ENTITY_MANAGER,
                    adapter: { kind: "custom", transport },
                    pollIntervalMs: NO_POLL_MS,
                }),
            () => EntitlementModule.register({ isGlobal: true }),
            () => LessonModule.register({ isGlobal: true }),
            () => AttemptModule.register({ isGlobal: true, relayRuns: RelayResultsProjection }),
            () =>
                CareerModule.register({
                    isGlobal: true,
                    entitlement: WorldCareerEntitlement,
                    lessons: WorldCareerEssentials,
                    progress: WorldCareerEssentials,
                }),
            () => HarnessModule.register({ isGlobal: true, relay: RelayResultsProjection }),
            () => HarnessExperienceMessageModule.register({}),
        ],
    }
}
