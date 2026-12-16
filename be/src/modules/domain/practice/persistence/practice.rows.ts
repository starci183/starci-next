import type {
    PracticeContent,
    PracticeExample,
    PracticeStarterCodes,
    PracticeTestSummary,
} from "../practice.contracts"

/** The live version of a problem as a read needs it: public text, starter codes and examples, never a test or a solution. */
export interface ProblemRow {
    /** The slug. */
    problem_id: string
    /** The version label. */
    version: string
    /** The pattern. */
    pattern_id: string
    /** The position inside the pattern. */
    order_index: number
    /** The difficulty. */
    difficulty: string
    /** The tags. */
    tags: ReadonlyArray<string>
    /** The CPU time limit in milliseconds. */
    time_limit_ms: number
    /** The memory limit in kilobytes. */
    memory_limit_kb: number
    /** The public text by locale. */
    content: PracticeContent
    /** The starter codes. */
    starter_codes: PracticeStarterCodes
    /** The public examples. */
    examples: ReadonlyArray<PracticeExample>
    /** The slug of the next live problem of the pattern, or null. */
    next_slug: string | null
}

/** One row of a pattern list: the problem with the standing of the viewer. */
export interface ProblemListRow {
    /** The slug. */
    problem_id: string
    /** The title in the asked locale. */
    title: string
    /** The difficulty. */
    difficulty: string
    /** The tags. */
    tags: ReadonlyArray<string>
    /** The position inside the pattern. */
    order_index: number
    /** `unsolved`, `attempted` or `accepted`. */
    status: string
    /** Whether the learner revealed the reference solution. */
    solution_revealed: boolean
    /** Whether the reveal came before the first Accepted. */
    solution_viewed: boolean
}

/** The standing of a learner on one problem. */
export interface StatusRow {
    /** `unsolved`, `attempted` or `accepted`. */
    status: string
    /** Whether the learner revealed the reference solution. */
    solution_revealed: boolean
    /** Whether the reveal came before the first Accepted. */
    solution_viewed: boolean
}

/** One stored submission. */
export interface SubmissionRow {
    /** The submission id. */
    submission_id: string
    /** The learner. */
    learner_id: string
    /** The problem slug. */
    problem_id: string
    /** The problem version. */
    problem_version: string
    /** The language. */
    language: string
    /** `run` or `submit`. */
    kind: string
    /** The verdict. */
    verdict: string
    /** The stable code of an internal error, or null. */
    failure_code: string | null
    /** The compiler output, or null. */
    compile_output: string | null
    /** The summary of each test. */
    tests: ReadonlyArray<PracticeTestSummary>
    /** How many tests passed. */
    passed_count: number
    /** How many tests the submission has. */
    total_count: number
    /** The slowest test in milliseconds, or null. */
    time_ms: number | null
    /** The highest memory in kilobytes, or null. */
    memory_kb: number | null
    /** When it was sent. */
    created_at: Date
}

/** One graded submit of a learner with the title of its problem. */
export interface SubmissionHistoryRow {
    /** The submission id. */
    submission_id: string
    /** The problem slug. */
    problem_id: string
    /** The problem title in the locale. */
    title: string
    /** The language id. */
    language: string
    /** The stored verdict. */
    verdict: string
    /** How many tests passed. */
    passed_count: number
    /** How many tests the submission has. */
    total_count: number
    /** The slowest test time, or null. */
    time_ms: number | null
    /** The highest memory, or null. */
    memory_kb: number | null
    /** When it was sent. */
    created_at: Date
}
