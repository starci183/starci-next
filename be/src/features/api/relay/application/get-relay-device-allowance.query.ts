import { Query } from "@nestjs/cqrs"
import type { RelayDeviceAllowance } from "@modules/domain/relay"
import type { ExecuteParams } from "@modules/platform/cqrs"
import type { GetRelayDeviceAllowanceRequest } from "./get-relay-device-allowance.contracts"

/** Asks how many devices the signed-in learner may pair. */
export class GetRelayDeviceAllowanceQuery extends Query<RelayDeviceAllowance> {
    constructor(readonly params: ExecuteParams<GetRelayDeviceAllowanceRequest>) {
        super()
    }
}
