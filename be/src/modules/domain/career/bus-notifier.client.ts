import { Injectable } from "@nestjs/common"
import { NotificationRequestedEvent } from "@modules/events/notification"
import { InjectBus, type AppBus } from "@modules/platform/bus"
import type {
    ExperienceNotificationKind,
    ExperienceNotificationParams,
    ExperienceNotifier,
} from "./experience-notifier.port"

@Injectable()
/** Publishes experience review notifications onto the application bus so `learning-worker` delivers them. */
export class BusNotifierClient implements ExperienceNotifier {
    constructor(@InjectBus() private readonly bus: AppBus) {}

    /** Publishes one notification request onto the outbox-backed application bus. */
    async notify(
        learnerId: string,
        kind: ExperienceNotificationKind,
        params: ExperienceNotificationParams,
        link: string,
    ): Promise<void> {
        await this.bus.publish(new NotificationRequestedEvent({ learnerId, kind, params, link }))
    }
}
