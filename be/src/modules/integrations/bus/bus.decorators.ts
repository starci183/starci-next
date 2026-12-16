import { BusConsumerRegistry, InboxDeduplicator } from "@starci/bus"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { BusDeliveryService } from "./bus-delivery.service"

/** Injects the inbox deduplicator of the bus integration. Parameter type: InboxDeduplicator. */
export const InjectInboxDeduplicator = (): TypedParameterDecorator<InboxDeduplicator> =>
    injector<InboxDeduplicator>(InboxDeduplicator)

/** Injects the bus consumer registry of the bus integration. Parameter type: BusConsumerRegistry. */
export const InjectBusConsumerRegistry = (): TypedParameterDecorator<BusConsumerRegistry> =>
    injector<BusConsumerRegistry>(BusConsumerRegistry)

/** Injects the deduplicating bus delivery runner. Parameter type: BusDeliveryService. */
export const InjectBusDeliveryRunner = (): TypedParameterDecorator<BusDeliveryService> =>
    injector<BusDeliveryService>(BusDeliveryService)
