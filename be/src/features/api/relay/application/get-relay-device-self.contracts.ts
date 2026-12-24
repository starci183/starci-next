import type { DevicePrincipal } from "@modules/domain/relay"

/** What reading whose device token this is takes: the device the credential proved. */
export interface GetRelayDeviceSelfRequest {
    /** The device and its learner, from the device token. */
    readonly device: DevicePrincipal
}
