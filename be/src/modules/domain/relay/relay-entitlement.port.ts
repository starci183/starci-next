import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Token of the entitlement port consumed by the relay capability. */
export const RELAY_ENTITLEMENT: unique symbol = Symbol("domain.relay.entitlement")

/** Essential part identifier checked for relay lab and scenario access. */
export type RelayEssentialPart = "1-essential" | "2-source" | "3-scenarios" | "4-apply" | "5-patterns"

/** Entitlement checks required by relay services. */
export interface RelayEntitlementPort {
    /** Resolves true when the learner holds an active premium entitlement. */
    isPremium(learnerId: string): Promise<boolean>
    /** Resolves true when the learner may read the given essential part, either as a free part or through premium. */
    mayReadEssentialPart(learnerId: string, part: RelayEssentialPart): Promise<boolean>
}

/** Injects the relay entitlement port. */
export const InjectRelayEntitlement = (): TypedParameterDecorator<RelayEntitlementPort> =>
    injector<RelayEntitlementPort>(RELAY_ENTITLEMENT)
