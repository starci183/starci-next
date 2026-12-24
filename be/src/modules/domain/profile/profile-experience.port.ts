import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { ProfileLocale, PublicCvLine } from "./profile.contracts"

/** Which public lines a CV reads. */
export interface PublicCvLinesLookup {
    /** The learner whose CV it is. */
    readonly learnerId: string
    /** The locale of the lines. */
    readonly locale: ProfileLocale
}

/**
 * The port through which the profile reads the experience StarCi verified: the app binds the read model of its own database. A line
 * reaches a public CV only while its item is verified, not revoked and shown by its learner.
 */
export interface ProfileExperienceSource {
    /** How many verified items the learner holds, shown or not. */
    getVerifiedCount(learnerId: string): Promise<number>
    /** The verified lines the learner shows, newest signature first. */
    getPublicLines(lookup: PublicCvLinesLookup): Promise<ReadonlyArray<PublicCvLine>>
}

/** Token of the experience port of the profile. */
export const PROFILE_EXPERIENCE: unique symbol = Symbol("domain.profile.experience")

/** Injects the experience port. Parameter type: ProfileExperienceSource. */
export const InjectProfileExperience = (): TypedParameterDecorator<ProfileExperienceSource> =>
    injector<ProfileExperienceSource>(PROFILE_EXPERIENCE)
