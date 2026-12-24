import {
    BUS,
    BUS_TRANSPORT,
    BusConsumerRegistry,
    InboxDeduplicator,
    OutboxMessageBus,
    OutboxRelayService,
    type BusStorePort,
    type MessageTransportAdapter,
} from "@starci/bus"
import { Module, type DynamicModule, type Provider } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { CLOCK, type Clock } from "@modules/platform/clock"
import { EventBusModule } from "@modules/platform/event-bus"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { TIMER, type Timer } from "@modules/platform/retry"
import { createBusDatabaseStore } from "./bus-database.adapter"
import { BusDeliveryService } from "./bus-delivery.service"
import { createBusRelay, createBusTransport } from "./bus-transport.client"
import { BUS_DELIVERY_RUNNER } from "./bus.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./bus.module-definition"

const BUS_STORE: unique symbol = Symbol("integrations.bus.store")

const createWorkerProviders = (options: typeof OPTIONS_TYPE): ReadonlyArray<Provider> => [
    {
        provide: BUS_TRANSPORT,
        useFactory: (logger: Logger, timer: Timer): MessageTransportAdapter =>
            createBusTransport(options.adapter, { logger, timer }),
        inject: [LOGGER, TIMER],
    },
    {
        provide: OutboxRelayService,
        useFactory: (store: BusStorePort, transport: MessageTransportAdapter, logger: Logger): OutboxRelayService =>
            createBusRelay(store, transport, options, logger),
        inject: [BUS_STORE, BUS_TRANSPORT, LOGGER],
    },
    {
        provide: BusConsumerRegistry,
        useFactory: (transport: MessageTransportAdapter): BusConsumerRegistry => new BusConsumerRegistry(transport),
        inject: [BUS_TRANSPORT],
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
        const connectionToken = options.connection
        const schema = options.schema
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

        return {
            ...base,
            global: isGlobal,
            imports: [...(base.imports ?? []), EventBusModule.register({})],
            providers: [...(base.providers ?? []), ...coreProviders, ...createWorkerProviders(options)],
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
