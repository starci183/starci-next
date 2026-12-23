import { Module, type Type } from "@nestjs/common"
import { EventEmitterTransportAdapter, OutboxRelayService, type DomainEventEnvelope } from "@starci/bus"
import type { ModuleFactory } from "@starci/test-world"
import { BusStreakClient, ProjectStreakOutboxService } from "@modules/domain/project"
import { StreakModule } from "@modules/domain/streak"
import { ProjectStreakMessageModule } from "@features/reactors/project-streak"
import { AppBusModule } from "@modules/integrations/bus"
import { CqrsModule } from "@modules/platform/cqrs"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"

/** Long enough that the relay never polls by itself inside a spec: a spec drains the outbox when it wants to. */
const NO_POLL_MS = 3_600_000

/** The transport of the world: the in-process one, which also keeps what it delivered so a spec can deliver it once more. */
export class RedeliveringTransport extends EventEmitterTransportAdapter {
    private readonly delivered: Array<DomainEventEnvelope> = []

    /** Delivers a batch and remembers it. */
    override async publishBatch(envelopes: ReadonlyArray<DomainEventEnvelope>): Promise<void> {
        this.delivered.push(...envelopes)
        await super.publishBatch(envelopes)
    }

    /** Delivers everything seen so far again, with the same event ids, as an at-least-once broker does. */
    async redeliver(): Promise<void> {
        await super.publishBatch([...this.delivered])
    }
}

@Module({ providers: [BusStreakClient, ProjectStreakOutboxService], exports: [BusStreakClient] })
/** The career side of the world: the client that puts an accepted run on the career outbox. */
export class WorldProjectStreakModule {}

/** One world of the project streak: its transport and the modules to boot. */
export interface ProjectStreakWorld {
    /** The transport between the career outbox and the reactor. */
    readonly transport: RedeliveringTransport
    /** The career client, the real outbox, relay and inbox, the reactor of learning-worker and the streak. */
    readonly modules: ReadonlyArray<ModuleFactory>
}

/** What a booted world resolves providers with. */
export interface ProjectStreakResolver {
    /** Answers the provider registered under the class. */
    resolve<TProvider>(token: Type<TProvider>): TProvider
}

/** Delivers everything waiting in the career outbox now; answers how many events left. */
export const drainRunsOf = (world: ProjectStreakResolver): Promise<number> => world.resolve(OutboxRelayService).drainOnce()

/** The way of an accepted project run to the streak, over the real database. */
export const projectStreakWorld = (): ProjectStreakWorld => {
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
            () => StreakModule.register({ isGlobal: true }),
            () => ({ module: WorldProjectStreakModule }),
            () => ({ module: ProjectStreakMessageModule }),
        ],
    }
}
