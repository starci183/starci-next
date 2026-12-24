import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { CourseLabPublishedPayload } from "@modules/events/learning"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeCareerCourseLabCommand } from "../../application/recompute-course-lab.command"
import { CareerCourseLabPublishedMessage } from "../../application/recompute-course-lab.contracts"

@Injectable()
/** Consumes `learning.course-lab-published` in `career-worker` and dispatches `RecomputeCareerCourseLabCommand`. */
export class CareerCourseLabPublishedConsumer implements EventConsumer<CourseLabPublishedPayload> {
    readonly name = "reactor-career-labs-course-lab-published"
    readonly event: EventClass<CourseLabPublishedPayload> = CareerCourseLabPublishedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the recompute command once per event id. */
    async handle(delivery: EventDelivery<CourseLabPublishedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeCareerCourseLabCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
