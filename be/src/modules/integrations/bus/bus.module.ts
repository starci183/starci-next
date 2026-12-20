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
    type BusStorePort,
    type MessageTransportAdapter,
} from "@starci/bus"
import { Module, type DynamicModule, type Provider } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { CLOCK, type Clock } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { EventBusModule } from "@modules/platform/event-bus"
import { createBusDatabaseStore } from "./bus-database.adapter"
import { BusDeliveryService } from "./bus-delivery.service"
import { BUS_DELIVERY_RUNNER } from "./bus.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./bus.module-definition"

const BUS_STORE: unique symbol = Symbol("integrations.bus.store")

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

const createWorkerProviders = (
    transport: MessageTransportAdapter,
    options: typeof OPTIONS_TYPE,
): ReadonlyArray<Provider> => [
    { provide: BUS_TRANSPORT, useValue: transport },
    {
        provide: OutboxRelayService,
        useFactory: (store: BusStorePort): OutboxRelayService =>
            new OutboxRelayService(store, transport, {
                pollIntervalMs: options.pollIntervalMs,
                batchSize: options.batchSize,
            }),
        inject: [BUS_STORE],
    },
    {
        provide: BusConsumerRegistry,
        useFactory: (): BusConsumerRegistry => new BusConsumerRegistry(transport),
    },
    BusDeliveryService,
    { provide: BUS_DELIVERY_RUNNER, useExisting: BusDeliveryService },
]

@Module({})
/** Thin application glue over `@starci/bus` wired to a TypeORM `EntityManager` via `BusDatabaseStore`. */
export class AppBusModule extends ConfigurableModuleClass {
    /** Registers the transactional bus, inbox deduplicator, and (when not `outboxOnly`) the relay and consumer registry. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const connectionToken = options.connection ?? CORE_ENTITY_MANAGER
        const schema = options.schema ?? "public"
        const isGlobal = options.isGlobal === true

        const coreProviders: ReadonlyArray<Provider> = [
            {
                provide: BUS_STORE,
                useFactory: (entityManager: EntityManager, clock: Clock): BusStorePort =>
                    createBusDatabaseStore({ entityManager, clock, schema }),
                inject: [connectionToken, CLOCK],
            },
            {
                provide: BUS,
                useFactory: (store: BusStorePort): OutboxMessageBus => new OutboxMessageBus(store),
                inject: [BUS_STORE],
            },
            {
                provide: InboxDeduplicator,
                useFactory: (store: BusStorePort): InboxDeduplicator => new InboxDeduplicator(store),
                inject: [BUS_STORE],
            },
        ]

        if (options.outboxOnly === true) {
            return {
                ...base,
                global: isGlobal,
                imports: [...(base.imports ?? []), EventBusModule.register({})],
                providers: [...(base.providers ?? []), ...coreProviders],
                exports: [...(base.exports ?? []), EventBusModule, BUS_STORE, BUS, InboxDeduplicator],
            }
        }

        const transport = createTransportAdapter(options.adapter)
        return {
            ...base,
            global: isGlobal,
            imports: [...(base.imports ?? []), EventBusModule.register({})],
            providers: [...(base.providers ?? []), ...coreProviders, ...createWorkerProviders(transport, options)],
            exports: [
                ...(base.exports ?? []),
                EventBusModule,
                BUS_STORE,
                BUS,
                InboxDeduplicator,
                BUS_TRANSPORT,
                OutboxRelayService,
                BusConsumerRegistry,
                BusDeliveryService,
                BUS_DELIVERY_RUNNER,
            ],
        }
    }
}
