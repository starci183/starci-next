import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { EssentialsLessonView, EssentialsProgressView } from "./essentials-evidence.policy"

/** Lookup parameters for reading a localized lesson in Essentials evidence evaluation. */
export interface EssentialsLessonLookup {
    readonly id: string
    readonly learnerId: string
    readonly locale: "vi" | "en"
}

/** Lookup parameters for reading a learner's attempt progress in Essentials evidence evaluation. */
export interface EssentialsAttemptLookup {
    readonly learnerId: string
    readonly lessonId: string
}

/** Port for reading Essentials lesson details without cross-context coupling. */
export interface EssentialsLessonSource {
    find(lookup: EssentialsLessonLookup): Promise<EssentialsLessonView>
}

/** Port for reading learner lesson progress without cross-context coupling. */
export interface EssentialsAttemptSource {
    progress(lookup: EssentialsAttemptLookup): Promise<EssentialsProgressView>
}

/** Injection token for the Essentials lesson source port. */
export const ESSENTIALS_LESSONS: unique symbol = Symbol("domain.career.essentials-lessons")

/** Injection token for the Essentials attempt source port. */
export const ESSENTIALS_ATTEMPTS: unique symbol = Symbol("domain.career.essentials-attempts")

/** Injects the Essentials lesson source port. */
export const InjectEssentialsLessons = (): TypedParameterDecorator<EssentialsLessonSource> =>
    injector<EssentialsLessonSource>(ESSENTIALS_LESSONS)

/** Injects the Essentials attempt source port. */
export const InjectEssentialsAttempts = (): TypedParameterDecorator<EssentialsAttemptSource> =>
    injector<EssentialsAttemptSource>(ESSENTIALS_ATTEMPTS)
