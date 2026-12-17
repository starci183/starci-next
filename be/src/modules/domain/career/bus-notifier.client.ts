import { Injectable } from "@nestjs/common"
import { CareerNotificationOutboxService } from "./career-notification-outbox.service"
import type {
    ExperienceNotificationKind,
    ExperienceNotificationParams,
    ExperienceNotifier,
} from "./experience-notifier.port"

@Injectable()
/** Publishes experience review notifications onto the application bus so `learning-worker` delivers them. */
export class BusNotifierClient implements ExperienceNotifier {
    constructor(private readonly outbox: CareerNotificationOutboxService) {}

    /** Publishes one notification request onto the outbox-backed application bus inside a career transaction. */
    async notify(
        learnerId: string,
        kind: ExperienceNotificationKind,
        params: ExperienceNotificationParams,
        link: string,
    ): Promise<void> {
        await this.outbox.publish({ learnerId, kind, params, link })
    }
}
