import { Module } from "@nestjs/common"
import { StartRelayPairingHandler } from "./application/start-relay-pairing.handler"
import { TakeRelayTokenHandler } from "./application/take-relay-token.handler"
import { GetRelayDeviceSelfHandler } from "./application/get-relay-device-self.handler"
import { GetRelayPairingHandler } from "./application/get-relay-pairing.handler"
import { ConfirmRelayDeviceHandler } from "./application/confirm-relay-device.handler"
import { GetRelayDeviceAllowanceHandler } from "./application/get-relay-device-allowance.handler"
import { ListRelayDevicesHandler } from "./application/list-relay-devices.handler"
import { RevokeRelayDeviceHandler } from "./application/revoke-relay-device.handler"
import { ConfigurableModuleClass } from "./relay.module-definition"

@Module({
    providers: [
        StartRelayPairingHandler,
        TakeRelayTokenHandler,
        GetRelayDeviceSelfHandler,
        GetRelayPairingHandler,
        ConfirmRelayDeviceHandler,
        ListRelayDevicesHandler,
        GetRelayDeviceAllowanceHandler,
        RevokeRelayDeviceHandler,
    ],
})
/** Application handlers of the relay feature: the CLI pairing handshake, the learner's own device doors and whose token a device holds. */
export class RelayApiModule extends ConfigurableModuleClass {}
