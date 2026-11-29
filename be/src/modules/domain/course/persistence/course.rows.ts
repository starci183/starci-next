/** One stored lab version as the reads return it. */
export interface CourseLabRow {
    /** The version label. */
    version: string
    /** The SHA-256 (hex) of the record. */
    content_hash: string
    /** The record. */
    record: unknown
}

/** The hash a stored version was written with. */
export interface CourseLabHashRow {
    /** The version label. */
    version: string
    /** The SHA-256 (hex) of the record. */
    content_hash: string
}

/** One case mark row. */
export interface CourseCaseMarkRow {
    /** The case id. */
    case_id: string
    /** Hint levels opened. */
    hints_opened: number
    /** Whether the case was ever green. */
    ever_green: boolean
    /** Whether the learner opened the case's solution. */
    solution_opened: boolean
    /** The option chosen before the first run, "" for a skip, null before. */
    predicted_option: string | null
    /** When the newest hint level was opened, or null. */
    hint_opened_at: Date | null
    /** Whether the case first turned green after the solution was opened. */
    assisted: boolean
}

/** The stored timeline of one case. */
export interface CourseCaseTraceRow {
    /** The case id. */
    case_id: string
    /** The `ranAt` of the run it belongs to. */
    ran_at: Date
    /** The events as stored (checked with the relay protocol's schema when written). */
    events: Array<{ atMs: number; service: string; kind: string; text: string; amount?: number; status?: number; failed?: true }>
}

/** The newest run of one case. */
export interface CourseCaseRunRow {
    /** The case id. */
    case_id: string
    /** green, red or error. */
    status: "green" | "red" | "error"
    /** When it ran on the machine. */
    ran_at: Date
    /** How long it took, in milliseconds. */
    duration_ms: number
    /** The learner's commit, or null. */
    learner_commit: string | null
    /** When the relay stored the run (the server's clock, the one hints are timed by). */
    created_at: Date
    /** Why it failed, or null. */
    failed: { invariant: string | null; invariants?: Array<string>; message: string; expected?: string; actual?: string } | null
}

/** One stored course version as the reads return it. */
export interface CourseCourseRow {
    /** The course id. */
    course_id: string
    /** The version label. */
    version: string
    /** The SHA-256 (hex) of the record. */
    content_hash: string
    /** The record. */
    record: unknown
}

/** The hash a stored course version was written with. */
export interface CourseCourseHashRow {
    /** The course id. */
    course_id: string
    /** The version label. */
    version: string
    /** The SHA-256 (hex) of the record. */
    content_hash: string
}

/** The terms of the live lab record of one lesson. */
export interface CourseLabTermsRow {
    /** The lesson id. */
    lesson_id: string
    /** The record's `allowedTerms`, as stored. */
    allowed_terms: unknown
    /** The ids of the record's happy cases then its unhappy cases, as stored (a json array); absent on an older read. */
    case_ids?: unknown
}

/** The learner's ever-green mark of one case, across lessons. */
export interface CourseLearnerMarkRow {
    /** The lesson id. */
    lesson_id: string
    /** The case id. */
    case_id: string
    /** Whether the case was green at least once. */
    ever_green: boolean
}

/** The status of the learner's newest run of one case, across lessons. */
export interface CourseLearnerRunRow {
    /** The lesson id. */
    lesson_id: string
    /** The case id. */
    case_id: string
    /** How the newest run ended: green, red or error. */
    status: string
}

/** The base, test and grader of the live files of a lab, as stored. */
export interface CourseLabFilesMetaRow {
    /** The facts, a json object. */
    meta: unknown
}

/** One slice of the files of a lab, as stored: a json array of files. */
export interface CourseLabFilesSliceRow {
    /** The files, a json array. */
    files: unknown
}

/** One stored concept graph version as the reads return it. */
export interface CourseConceptGraphRow {
    /** The graph key (`essentials`). */
    graph_id: string
    /** The version label. */
    version: string
    /** The SHA-256 (hex) of the record. */
    content_hash: string
    /** The record. */
    record: unknown
}

/** The hash a stored concept graph version was written with. */
export interface CourseConceptGraphHashRow {
    /** The graph key (`essentials`). */
    graph_id: string
    /** The version label. */
    version: string
    /** The SHA-256 (hex) of the record. */
    content_hash: string
}
