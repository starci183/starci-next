import { CommandHandler } from "@nestjs/cqrs"
import { NotificationService } from "@modules/domain/notification"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { DeliverCareerNotificationCommand } from "./deliver-career-notification.command"

@CommandHandler(DeliverCareerNotificationCommand)
/** Hands a career notification event to `NotificationService`. */
export class DeliverCareerNotificationHandler extends ICQRSHandler<DeliverCareerNotificationCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly notifications: NotificationService,
    ) {
        super(logger)
    }

    protected override process(command: DeliverCareerNotificationCommand): Promise<void> {
        return this.notifications.notifyOnce(
            command.params.request.eventId,
            command.params.request.payload.learnerId,
            command.params.request.payload.kind,
            command.params.request.payload.params,
            command.params.request.payload.link,
        )
    }
}
