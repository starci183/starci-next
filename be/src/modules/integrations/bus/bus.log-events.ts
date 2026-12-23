/** Log events of the bus. */
export enum BusLogEvent {
    /** Recorded events could not be passed on; they stay in the outbox and the relay tries again. */
    RelayFailed = "bus.relay_failed",
    /** The transport reported a failure: a delivery that failed, a message nobody can read, or a subscription that ended. */
    TransportFailed = "bus.transport_failed",
    /** The transport is lost for good, so the process ends and the platform starts it again. */
    TransportClosed = "bus.transport_closed",
}
