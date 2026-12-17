import { CommandHandler } from "@nestjs/cqrs"
import { RelayUploadService, type UploadReceipt } from "@modules/domain/relay"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { UploadRelayEventCommand } from "./upload-relay-event.command"

@CommandHandler(UploadRelayEventCommand)
/**
 * Stores one upload of the device through one relay call.
 */
export class UploadRelayEventHandler extends ICQRSHandler<UploadRelayEventCommand, UploadReceipt> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly uploads: RelayUploadService,
    ) {
        super(logger)
    }

    protected override process(command: UploadRelayEventCommand): Promise<UploadReceipt> {
        return this.uploads.upload(command.params.request.device, command.params.request.upload)
    }
}
