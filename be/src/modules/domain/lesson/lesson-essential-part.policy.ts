/** The five parts of an Essentials lesson, in order. */
export const LESSON_ESSENTIAL_PARTS = ["1-essential", "2-source", "3-scenarios", "4-apply", "5-patterns"] as const

/** One part of an Essentials lesson. */
export type LessonEssentialPart = (typeof LESSON_ESSENTIAL_PARTS)[number]

/** The parts of an Essentials lesson that need no Premium by default (Core only). */
export const DEFAULT_LESSON_ESSENTIAL_FREE_PARTS: ReadonlyArray<LessonEssentialPart> = ["1-essential"]

/** The parts a learner may read: every part with Premium, the free parts without. */
export const openLessonEssentialPartsOf = (
    free: ReadonlyArray<LessonEssentialPart>,
    isPremium: boolean,
): ReadonlyArray<LessonEssentialPart> =>
    isPremium ? LESSON_ESSENTIAL_PARTS : LESSON_ESSENTIAL_PARTS.filter((part) => free.includes(part))

/** The parts of the list a learner may not read: what the view marks locked and what a door refuses. */
export const lockedLessonEssentialPartsOf = (
    open: ReadonlyArray<LessonEssentialPart>,
): ReadonlyArray<LessonEssentialPart> => LESSON_ESSENTIAL_PARTS.filter((part) => !open.includes(part))
