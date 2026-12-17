import { Injectable } from "@nestjs/common"
import type { MessageBus } from "./event-bus.contracts"
import { InjectEventBus } from "./event-bus.decorators"

@Injectable()
/** Platform facade exposing the transactional message bus port. */
export class EventBusService {
    constructor(@InjectEventBus() private readonly bus: MessageBus) {}

    /** Publishes a typed domain event through the underlying message bus. */
    publish(
        event: Parameters<MessageBus["publish"]>[0],
        tx: unknown,
        correlationId: string,
    ): Promise<void> {
        return this.bus.publish(event, tx, correlationId)
    }
}
