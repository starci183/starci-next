import { QueryHandler } from "@nestjs/cqrs"
import { RelayDeviceService, type DevicePrincipal } from "@modules/domain/relay"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetRelayDeviceSelfQuery } from "./get-relay-device-self.query"

@QueryHandler(GetRelayDeviceSelfQuery)
/** Reads whose credential a device token is. One relay-service call. */
export class GetRelayDeviceSelfHandler extends ICQRSHandler<GetRelayDeviceSelfQuery, DevicePrincipal> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly devices: RelayDeviceService,
    ) {
        super(logger)
    }

    protected override process(query: GetRelayDeviceSelfQuery): Promise<DevicePrincipal> {
        return this.devices.self(query.params.request.device)
    }
}
