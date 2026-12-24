import { Module } from "@nestjs/common"
import { RelayApiModule } from "../../relay.module"
import { GetRelayDeviceSelfResolver } from "./get-relay-device-self.resolver"
import { GetRelayPairingResolver } from "./get-relay-pairing.resolver"
import { ConfirmRelayDeviceResolver } from "./confirm-relay-device.resolver"
import { RevokeRelayDeviceResolver } from "./revoke-relay-device.resolver"
import { GetRelayDeviceAllowanceResolver } from "./get-relay-device-allowance.resolver"
import { ListRelayDevicesResolver } from "./list-relay-devices.resolver"
import { ConfigurableModuleClass } from "./relay-graphql.module-definition"

@Module({
    imports: [RelayApiModule.register({})],
    providers: [
        GetRelayDeviceSelfResolver,
        GetRelayPairingResolver,
        ConfirmRelayDeviceResolver,
        RevokeRelayDeviceResolver,
        ListRelayDevicesResolver,
        GetRelayDeviceAllowanceResolver,
    ],
})
/**
 * The GraphQL transport of the relay feature: the learner's pairing preview, confirm, device list, device allowance and revoke, and
 * whose token a device holds.
 */
export class RelayGraphqlModule extends ConfigurableModuleClass {}
