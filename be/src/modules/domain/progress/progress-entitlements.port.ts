import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/**
 * The port through which the progress read model checks whether a learner holds an active Premium entitlement; the app binds the
 * entitlements projection when composed.
 */
export interface ProgressEntitlementsPort {
    /** Whether the learner has an active entitlement. */
    getHasActiveEntitlement(learnerId: string): Promise<boolean>
}

/** Token of the entitlements port for progress. */
export const PROGRESS_ENTITLEMENTS: unique symbol = Symbol("domain.progress.entitlements")

/** Injects the entitlements port. Parameter type: ProgressEntitlementsPort. */
export const InjectProgressEntitlements = (): TypedParameterDecorator<ProgressEntitlementsPort> =>
    injector<ProgressEntitlementsPort>(PROGRESS_ENTITLEMENTS)
