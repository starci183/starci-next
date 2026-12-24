import { Query } from "@nestjs/cqrs"
import type { DevicePrincipal } from "@modules/domain/relay"
import type { PublicExecuteParams } from "@modules/platform/cqrs"
import type { GetRelayDeviceSelfRequest } from "./get-relay-device-self.contracts"

/** Reads whose credential a device token is: the device and its learner, while the device stays paired. */
export class GetRelayDeviceSelfQuery extends Query<DevicePrincipal> {
    constructor(readonly params: PublicExecuteParams<GetRelayDeviceSelfRequest>) {
        super()
    }
}
