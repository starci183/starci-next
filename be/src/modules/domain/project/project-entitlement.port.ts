import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Port through which the project capability checks whether a learner has Premium access. */
export interface ProjectEntitlementPort {
    /** Whether the learner currently holds Premium access. */
    getHasActiveEntitlement(learnerId: string): Promise<boolean>
}

/** Token of the project entitlement port. */
export const PROJECT_ENTITLEMENT: unique symbol = Symbol("domain.project.entitlement")

/** Injects the project entitlement port. Parameter type: ProjectEntitlementPort. */
export const InjectProjectEntitlement = (): TypedParameterDecorator<ProjectEntitlementPort> =>
    injector<ProjectEntitlementPort>(PROJECT_ENTITLEMENT)
