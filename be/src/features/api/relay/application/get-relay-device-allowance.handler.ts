import { QueryHandler } from "@nestjs/cqrs"
import { RelayDeviceService, type RelayDeviceAllowance } from "@modules/domain/relay"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetRelayDeviceAllowanceQuery } from "./get-relay-device-allowance.query"

@QueryHandler(GetRelayDeviceAllowanceQuery)
/** Answers how many devices the signed-in learner may pair. One relay-service call. */
export class GetRelayDeviceAllowanceHandler extends ICQRSHandler<GetRelayDeviceAllowanceQuery, RelayDeviceAllowance> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly devices: RelayDeviceService,
    ) {
        super(logger)
    }

    protected override process(query: GetRelayDeviceAllowanceQuery): Promise<RelayDeviceAllowance> {
        return this.devices.allowance(query.params.principal.id)
    }
}
