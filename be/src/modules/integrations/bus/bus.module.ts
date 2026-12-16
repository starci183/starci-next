import {
    BUS,
    BUS_TRANSPORT,
    BusConsumerRegistry,
    EventEmitterTransportAdapter,
    InboxDeduplicator,
    NatsJetStreamTransportAdapter,
    OutboxMessageBus,
    OutboxRelayService,
    type BusAdapterConfig,
    type MessageTransportAdapter,
} from "@starci/bus"
import { Module, type DynamicModule, type Provider } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { BusDatabaseStore } from "./bus-database.store"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./bus.module-definition"

const createTransportAdapter = (config: BusAdapterConfig | undefined): MessageTransportAdapter => {
    const selected: BusAdapterConfig = config ?? { kind: "event-emitter" }
    switch (selected.kind) {
        case "event-emitter":
            return new EventEmitterTransportAdapter()
        case "nats":
            return new NatsJetStreamTransportAdapter({
                servers: selected.servers,
                stream: selected.stream,
            })
        case "custom":
            return selected.transport
    }
}

@Module({})
/** Thin application glue over `@starci/bus` wired to a TypeORM `EntityManager` via `BusDatabaseStore`. */
export class AppBusModule extends ConfigurableModuleClass {
    /** Registers the transactional bus, inbox deduplicator, and (when not `outboxOnly`) the relay and consumer registry. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const connectionToken = options.connection ?? CORE_ENTITY_MANAGER
        const schema = options.schema ?? "public"
        const isGlobal = options.isGlobal === true
        const outboxOnly = options.outboxOnly === true

        const storeProvider: Provider = {
            provide: BusDatabaseStore,
            useFactory: (entityManager: EntityManager): BusDatabaseStore => new BusDatabaseStore(entityManager, schema),
            inject: [connectionToken],
        }

        const busProvider: Provider = {
            provide: BUS,
            useFactory: (store: BusDatabaseStore): OutboxMessageBus => new OutboxMessageBus(store),
            inject: [BusDatabaseStore],
        }

        const inboxProvider: Provider = {
            provide: InboxDeduplicator,
            useFactory: (store: BusDatabaseStore): InboxDeduplicator => new InboxDeduplicator(store),
            inject: [BusDatabaseStore],
        }

        if (outboxOnly) {
            return {
                ...base,
                global: isGlobal,
                providers: [...(base.providers ?? []), storeProvider, busProvider, inboxProvider],
                exports: [...(base.exports ?? []), BusDatabaseStore, BUS, InboxDeduplicator],
            }
        }

        const transport = createTransportAdapter(options.adapter)

        const transportProvider: Provider = {
            provide: BUS_TRANSPORT,
            useValue: transport,
        }

        const relayProvider: Provider = {
            provide: OutboxRelayService,
            useFactory: (store: BusDatabaseStore): OutboxRelayService =>
                new OutboxRelayService(store, transport, {
                    pollIntervalMs: options.pollIntervalMs,
                    batchSize: options.batchSize,
                }),
            inject: [BusDatabaseStore],
        }

        const registryProvider: Provider = {
            provide: BusConsumerRegistry,
            useFactory: (): BusConsumerRegistry => new BusConsumerRegistry(transport),
        }

        return {
            ...base,
            global: isGlobal,
            providers: [
                ...(base.providers ?? []),
                storeProvider,
                busProvider,
                inboxProvider,
                transportProvider,
                relayProvider,
                registryProvider,
            ],
            exports: [
                ...(base.exports ?? []),
                BusDatabaseStore,
                BUS,
                InboxDeduplicator,
                BUS_TRANSPORT,
                OutboxRelayService,
                BusConsumerRegistry,
            ],
        }
    }
}
