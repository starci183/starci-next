import { Injectable } from "@nestjs/common"
import {
    LessonCatalogUpdatedEvent,
    type LessonCatalogUpdatedPayload,
} from "@modules/events/learning"
import {
    InboxDeduplicator,
    type MessageConsumer,
    type MessageDelivery,
} from "@modules/integrations/bus"
import { LessonCatalogProjection } from "@modules/projections/lesson-catalog"

@Injectable()
/** Consumes `learning.lesson-catalog-updated` in `career-worker` and updates `LessonCatalogProjection`. */
export class LessonCatalogUpdatedConsumer implements MessageConsumer<LessonCatalogUpdatedPayload> {
    readonly name = "reactor.career-projections.lesson-catalog-updated"
    readonly topic: string = LessonCatalogUpdatedEvent.topic

    constructor(
        private readonly inbox: InboxDeduplicator,
        private readonly projection: LessonCatalogProjection,
    ) {}

    /** Recomputes the lesson catalog entry once per event id and acknowledges the delivery. */
    async handle(delivery: MessageDelivery<LessonCatalogUpdatedPayload>): Promise<void> {
        try {
            const payload = LessonCatalogUpdatedEvent.parse(delivery.envelope.payload)
            await this.inbox.runOnce(undefined, this.name, delivery.envelope.id, () =>
                this.projection.recomputeCatalog({
                    lessonId: payload.lessonId,
                    version: payload.version,
                    topic: payload.topic,
                    category: payload.category,
                    difficulty: payload.difficulty,
                    titles: payload.titles,
                    status: payload.status,
                    sourceEventId: delivery.envelope.id,
                }),
            )
            await delivery.ack()
        } catch (cause) {
            await delivery.nack(true)
            throw cause
        }
    }
}
