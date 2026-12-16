import { BusConsumerRegistry, InboxDeduplicator } from "@starci/bus"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { BusDeliveryRunner } from "./bus-delivery.runner"

/** Injects the inbox deduplicator of the bus integration. Parameter type: InboxDeduplicator. */
export const InjectInboxDeduplicator = (): TypedParameterDecorator<InboxDeduplicator> =>
    injector<InboxDeduplicator>(InboxDeduplicator)

/** Injects the bus consumer registry of the bus integration. Parameter type: BusConsumerRegistry. */
export const InjectBusConsumerRegistry = (): TypedParameterDecorator<BusConsumerRegistry> =>
    injector<BusConsumerRegistry>(BusConsumerRegistry)

/** Injects the deduplicating bus delivery runner. Parameter type: BusDeliveryRunner. */
export const InjectBusDeliveryRunner = (): TypedParameterDecorator<BusDeliveryRunner> =>
    injector<BusDeliveryRunner>(BusDeliveryRunner)
