import { Injectable } from "@nestjs/common"
import {
    PracticeUpdatedEvent,
    type PracticeUpdatedPayload,
} from "@modules/events/learning"
import {
    InboxDeduplicator,
    type MessageConsumer,
    type MessageDelivery,
} from "@modules/integrations/bus"
import { PracticeSummaryProjection } from "@modules/projections/practice-summary"

@Injectable()
/** Consumes `learning.practice-updated` in `career-worker` and updates `PracticeSummaryProjection`. */
export class PracticeUpdatedConsumer implements MessageConsumer<PracticeUpdatedPayload> {
    readonly name = "reactor.career-projections.practice-updated"
    readonly topic: string = PracticeUpdatedEvent.topic

    constructor(
        private readonly inbox: InboxDeduplicator,
        private readonly projection: PracticeSummaryProjection,
    ) {}

    /** Recomputes the learner's practice summary once per event id and acknowledges the delivery. */
    async handle(delivery: MessageDelivery<PracticeUpdatedPayload>): Promise<void> {
        try {
            const payload = PracticeUpdatedEvent.parse(delivery.envelope.payload)
            await this.inbox.runOnce(undefined, this.name, delivery.envelope.id, () =>
                this.projection.recomputeSummary({
                    learnerId: payload.learnerId,
                    solvedCount: payload.solvedCount,
                    acceptedSubmissions: payload.acceptedSubmissions,
                    patterns: payload.patterns,
                    lastSubmissionAt: payload.lastSubmissionAt,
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
