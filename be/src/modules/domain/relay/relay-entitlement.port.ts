import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Token of the entitlement port consumed by the relay capability. */
export const RELAY_ENTITLEMENT: unique symbol = Symbol("domain.relay.entitlement")

/** The Premium question the relay services ask; the app binds the read model of its own database that answers it. */
export interface RelayEntitlementPort {
    /** Resolves true while the learner holds an active Premium entitlement. */
    getHasActiveEntitlement(learnerId: string): Promise<boolean>
}

/** Injects the relay entitlement port. */
export const InjectRelayEntitlement = (): TypedParameterDecorator<RelayEntitlementPort> =>
    injector<RelayEntitlementPort>(RELAY_ENTITLEMENT)
