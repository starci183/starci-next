import type { PracticeLocale } from "./practice.contracts"
import { PRACTICE_PATTERN_COPY } from "./messages/practice.messages"

/** One pattern of the catalog: its id (the data folder) and its title in each locale. */
export interface PracticePatternEntry {
    /** The pattern id, as the teacher's data names the domain. */
    readonly id: string
    /** The title by locale. */
    readonly titles: Readonly<Record<PracticeLocale, string>>
}

/** A catalog entry whose titles are read from the practice message catalog; a missing title shows the id, so a gap is visible. */
const pattern = (id: string): PracticePatternEntry => ({
    id,
    titles: {
        vi: PRACTICE_PATTERN_COPY.vi[`pattern.${id}`] ?? id,
        en: PRACTICE_PATTERN_COPY.en[`pattern.${id}`] ?? id,
    },
})

/** The twenty patterns of the teacher's problems in the order the learner meets them, from the basics to the heavier ones. */
export const PRACTICE_PATTERNS: ReadonlyArray<PracticePatternEntry> = [
    pattern("arrays"),
    pattern("strings"),
    pattern("hashing"),
    pattern("twoPointers"),
    pattern("slidingWindow"),
    pattern("sorting"),
    pattern("binarySearch"),
    pattern("stack"),
    pattern("queue"),
    pattern("linkedList"),
    pattern("recursion"),
    pattern("backtracking"),
    pattern("trees"),
    pattern("heap"),
    pattern("graph"),
    pattern("greedy"),
    pattern("dynamicProgramming"),
    pattern("matrix"),
    pattern("math"),
    pattern("bitManipulation"),
]

/** The ids of the patterns, in catalog order. */
export const PRACTICE_PATTERN_IDS: ReadonlyArray<string> = PRACTICE_PATTERNS.map((pattern) => pattern.id)

/** The position of a pattern in the catalog; unknown patterns sort last. */
export const patternPositionOf = (patternId: string): number => {
    const index = PRACTICE_PATTERN_IDS.indexOf(patternId)
    return index === -1 ? PRACTICE_PATTERN_IDS.length : index
}

/** The title of a pattern in a locale; an unknown pattern is titled by its id. */
export const patternTitleOf = (patternId: string, locale: PracticeLocale): string =>
    PRACTICE_PATTERNS.find((pattern) => pattern.id === patternId)?.titles[locale] ?? patternId
