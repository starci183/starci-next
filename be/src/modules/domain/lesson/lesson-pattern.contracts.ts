/** The Pattern stacks of a lesson (`sections/5-patterns/patterns.yaml`): where a real project keeps the pattern, per stack. */

/** The two states of a Pattern stack: ready to read, or announced. */
export const LESSON_PATTERN_STATUSES = ["ready", "soon"] as const

/** One state of a Pattern stack. */
export type LessonPatternStatus = (typeof LESSON_PATTERN_STATUSES)[number]

/** One file of a Pattern reference with what it holds. */
export interface LessonPatternFile {
    /** The path inside the reference folder. */
    readonly path: string
    /** What it holds. */
    readonly note: string
}

/** The snippet a Pattern stack shows: the business code that only declares the event. */
export interface LessonPatternSnippet {
    /** The language of the code (`ts`). */
    readonly lang: string
    /** The file it comes from. */
    readonly file: string
    /** The code. */
    readonly code: string
}

/** One stack of Pattern (`sections/5-patterns/patterns.yaml`, schema `essentials-patterns@1`): where a real project keeps the pattern. Not graded. */
export interface LessonPattern {
    /** The stack id (`nestjs`, `go`, `spring`, `dotnet`). */
    readonly stack: string
    /** Ready to read, or announced. */
    readonly status: LessonPatternStatus
    /** The GitHub repository (`starci183/patterns-demo`), or empty. */
    readonly repo: string
    /** The folder inside it, or empty. */
    readonly path: string
    /** Where to place the code. */
    readonly where: string
    /** How far to apply it. */
    readonly howFar: string
    /** What happens when the server goes down. */
    readonly whenDown: string
    /** The main files. */
    readonly files: ReadonlyArray<LessonPatternFile>
    /** The snippet, or null. */
    readonly snippet: LessonPatternSnippet | null
}
