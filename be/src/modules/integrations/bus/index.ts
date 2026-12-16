export {
    BUS,
    BUS_ERROR_KINDS,
    BusConsumerRegistry,
    InboxDeduplicator,
    InjectBus,
    defineEvent,
} from "@starci/bus"
export type { MessageBus, MessageConsumer, MessageDelivery } from "@starci/bus"
export { parseBusConfig } from "./bus.config"
export type { AppBusConfig } from "./bus.config"
export { AppBusModule } from "./bus.module"
