import { Injectable } from "@nestjs/common"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Port through which the project capability checks whether a learner has Premium access. */
export interface ProjectEntitlementPort {
    /** Whether the learner currently holds Premium access. */
    isPremium(learnerId: string): Promise<boolean>
}

/** Token of the project entitlement port. */
export const PROJECT_ENTITLEMENT: unique symbol = Symbol("domain.project.entitlement")

/** Injects the project entitlement port. Parameter type: ProjectEntitlementPort. */
export const InjectProjectEntitlement = (): TypedParameterDecorator<ProjectEntitlementPort> =>
    injector<ProjectEntitlementPort>(PROJECT_ENTITLEMENT)

@Injectable()
/** Default entitlement adapter when none is bound: refuses Premium-only actions. */
export class UnconfiguredEntitlementClient implements ProjectEntitlementPort {
    /** Always answers false until a real entitlement adapter is bound. */
    isPremium(_learnerId: string): Promise<boolean> {
        return Promise.resolve(false)
    }
}
