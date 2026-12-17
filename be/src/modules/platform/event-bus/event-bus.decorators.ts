import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { BUS, type MessageBus } from "./event-bus.contracts"

export { BUS } from "./event-bus.contracts"

/** Injects the transactional message bus port. Parameter type: MessageBus. */
export const InjectEventBus = (): TypedParameterDecorator<MessageBus> => injector<MessageBus>(BUS)
