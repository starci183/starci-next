import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type {
    EssentialsLessonView,
    EssentialsProgressView,
    EssentialsProvedOutcome,
} from "./essentials-evidence.policy"

/** The lesson, or null when the source does not know it: unavailable, never a lesson that teaches nothing. */
export type OptionalEssentialsLessonView = EssentialsLessonView | null

/** Lookup parameters for reading a localized lesson in Essentials evidence evaluation. */
export interface EssentialsLessonLookup {
    /** Id of the lesson to read. */
    readonly id: string
    /** Id of the learner the lesson is read for. */
    readonly learnerId: string
    /** Language the lesson texts are returned in, Vietnamese or English. */
    readonly locale: "vi" | "en"
}

/** Lookup parameters for reading a learner's attempt progress in Essentials evidence evaluation. */
export interface EssentialsAttemptLookup {
    /** Id of the learner whose attempt progress is read. */
    readonly learnerId: string
    /** Id of the lesson whose attempt progress is read. */
    readonly lessonId: string
}

/** Port for reading Essentials lesson details without cross-context coupling; the app binds `LessonCatalogProjection`. */
export interface EssentialsLessonSource {
    /** Loads the lesson view for the lookup, in the locale the lookup asks for; null when the source does not know the lesson. */
    find(lookup: EssentialsLessonLookup): Promise<OptionalEssentialsLessonView>
}

/** What an event says a learner proved in a lesson. */
export interface EssentialsProofFact extends EssentialsAttemptLookup {
    /** The proved outcomes. */
    readonly outcomes: ReadonlyArray<EssentialsProvedOutcome>
    /** Id of the event that carries them. */
    readonly sourceEventId: string
}

/** Port for reading learner lesson progress without cross-context coupling; the app binds `LessonProgressProjection`. */
export interface EssentialsAttemptSource {
    /** Loads the learner's outcome progress through the lesson the lookup names. */
    getProgress(lookup: EssentialsAttemptLookup): Promise<EssentialsProgressView>
    /** Takes in the outcomes an event says the learner proved; a repeated or late one lowers nothing. */
    recomputeProgress(fact: EssentialsProofFact): Promise<void>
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
