/** The device a token proves and the learner who paired it. */
export interface CareerApiDevice {
    /** Id of the device. */
    readonly deviceId: string
    /** Id of the learner the device acts for. */
    readonly learnerId: string
}

/** What another app may ask career-api about the holder of a device token. */
export interface CareerApiGateway {
    /** The device this token proves now; a revoked or unknown token and every failure throw a CareerApiError. */
    relayDeviceSelf(deviceToken: string): Promise<CareerApiDevice>
}
