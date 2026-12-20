import { BusConsumerRegistry, InboxDeduplicator } from "@starci/bus"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { BusDeliveryService } from "./bus-delivery.service"

/**
 * Token of the deduplicating bus delivery runner, bound to `BusDeliveryService` by the module. A token rather than the class keeps
 * this file free of a value import of the service, which itself imports the injectors here.
 */
export const BUS_DELIVERY_RUNNER: unique symbol = Symbol("integrations.bus.delivery-runner")

/** Injects the inbox deduplicator of the bus integration. Parameter type: InboxDeduplicator. */
export const InjectInboxDeduplicator = (): TypedParameterDecorator<InboxDeduplicator> =>
    injector<InboxDeduplicator>(InboxDeduplicator)

/** Injects the bus consumer registry of the bus integration. Parameter type: BusConsumerRegistry. */
export const InjectBusConsumerRegistry = (): TypedParameterDecorator<BusConsumerRegistry> =>
    injector<BusConsumerRegistry>(BusConsumerRegistry)

/** Injects the deduplicating bus delivery runner. Parameter type: BusDeliveryService. */
export const InjectBusDeliveryRunner = (): TypedParameterDecorator<BusDeliveryService> =>
    injector<BusDeliveryService>(BUS_DELIVERY_RUNNER)
