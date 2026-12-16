import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Port for checking whether a learner holds active Premium access in the career context. */
export interface CareerPremiumSource {
    /** Returns true when the learner holds active Premium access. */
    isPremium(learnerId: string): Promise<boolean>
}

/** Injection token for the career Premium access check. */
export const CAREER_PREMIUM: unique symbol = Symbol("domain.career.premium")

/** Injects the career Premium access port. */
export const InjectCareerPremium = (): TypedParameterDecorator<CareerPremiumSource> =>
    injector<CareerPremiumSource>(CAREER_PREMIUM)
