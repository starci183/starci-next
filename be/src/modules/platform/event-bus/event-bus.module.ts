import { Module } from "@nestjs/common"
import { ConfigurableModuleClass } from "./event-bus.module-definition"
import { EventBusService } from "./event-bus.service"

@Module({
    providers: [EventBusService],
    exports: [EventBusService],
})
/** Platform module exposing the transactional event bus facade. */
export class EventBusModule extends ConfigurableModuleClass {}
