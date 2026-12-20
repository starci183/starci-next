import type {
    CourseCatalogDetailView,
    CourseCatalogEntryView,
    CourseCatalogLessonView,
    CourseLabTerms,
    CourseLessonProgressView,
} from "./course-catalog.contracts"
import { labCaseIdsSchema, labTermsSchema } from "./course-catalog.schema"
import { unlockedIdsOf } from "./course-case.policy"
import type { CourseRecord } from "./course-record.policy"

/** Minimal case mark for progress calculation. */
export interface ProgressCaseMark {
    /** The case this mark belongs to, matched against the lab's case order. */
    readonly caseId: string
    /** True once the learner has ever passed this case green, which keeps the next case open even after a later red run. */
    readonly everGreen: boolean
}

/** Minimal case run for progress calculation. */
export interface ProgressCaseRun {
    /** The case this run belongs to; a run of a case the lab no longer has counts for nothing. */
    readonly caseId: string
    /** The stored run outcome, where only the value green counts as a pass. */
    readonly status: string
}

/** The case ids of a stored lab record (happy then unhappy), or none when the stored value is not a list of ids. */
export const labCaseIdsOf = (value: unknown): ReadonlyArray<string> => {
    const parsed = labCaseIdsSchema.safeParse(value)
    return parsed.success ? parsed.data : []
}

const progressStateOf = (passed: number, total: number, started: boolean): CourseLessonProgressView["state"] => {
    if (total > 0 && passed === total) return "DONE"
    return started ? "IN_PROGRESS" : "NOT_STARTED"
}

/**
 * The learner's progress on one lab (owner 2026-11-29), from stored facts only: `passed` counts the cases whose newest run is green in an open
 * case (open: the first case, or the one before it was ever green; essentials rule 1), the same count as the lesson's lab card and the
 * server's submit gate; `DONE` when every case passed, `NOT_STARTED` when no case of the lab has a stored run, else `IN_PROGRESS`.
 * A run of a case the lab no longer has counts for nothing.
 */
export const lessonProgressOf = (
    order: ReadonlyArray<string>,
    marks: ReadonlyArray<ProgressCaseMark>,
    runs: ReadonlyArray<ProgressCaseRun>,
): CourseLessonProgressView => {
    const unlocked = unlockedIdsOf(
        order.map((caseId) => ({ caseId })),
        marks,
    )
    const statusOf = new Map(runs.map((run) => [run.caseId, run.status]))
    const passed = order.filter((caseId) => unlocked.has(caseId) && statusOf.get(caseId) === "green").length
    const total = order.length
    const started = order.some((caseId) => statusOf.has(caseId))
    return { state: progressStateOf(passed, total, started), passed, total }
}

/** The allowed terms of a stored lab record, or none when the record does not carry them in the lab@2 shape. */
export const labTermsOf = (value: unknown): CourseLabTerms => {
    const parsed = labTermsSchema.safeParse(value)
    return parsed.success ? parsed.data.map((each) => ({ id: each.id, term: each.term })) : []
}

/**
 * One lesson of a course: its concept worded by the lab record's own term (else the concept id), and whether a lab is live. A title is the
 * concept's English name in every locale (lessons.md section 1: the title is the concept name, 100% English): the lesson of a one-lesson
 * course takes its course's English title, so the catalog row and every page of the lesson say the same name; a lesson among several keeps
 * its concept term.
 */
const lessonViewOf = (
    record: CourseRecord,
    lesson: CourseRecord["lessons"][number],
    labs: ReadonlyMap<string, CourseLabTerms>,
    progress: ReadonlyMap<string, CourseLessonProgressView>,
): CourseCatalogLessonView => {
    const held = labs.get(lesson.id)
    const conceptTerm = held?.find((each) => each.id === lesson.concept)?.term ?? lesson.concept
    const title = record.lessons.length === 1 ? englishTitleOf(record) : { vi: conceptTerm, en: conceptTerm }
    return {
        lessonId: lesson.id,
        concept: lesson.concept,
        conceptTerm,
        title,
        available: held !== undefined,
        // Progress belongs to a live lab only: a lesson with none has nothing to start.
        progress: held === undefined ? null : (progress.get(lesson.id) ?? null),
    }
}

/** A course's title in every locale: its English name (lessons.md section 1, the title is the concept name, 100% English). */
const englishTitleOf = (record: CourseRecord): CourseCatalogEntryView["title"] => ({ vi: record.title.en, en: record.title.en })

/** The catalog's order of two courses: by their place in the concept graph, a course with none after every course with one, then by id. */
export const catalogOrderCompare = (a: CourseCatalogEntryView, b: CourseCatalogEntryView): number => {
    const left = a.order ?? Number.POSITIVE_INFINITY
    const right = b.order ?? Number.POSITIVE_INFINITY
    if (left !== right) return left < right ? -1 : 1
    if (a.courseId < b.courseId) return -1
    return a.courseId > b.courseId ? 1 : 0
}

/**
 * A course for the catalog list: its texts, its place in the graph's order and its lessons in teaching order, each marked available when a
 * lab record of it is live and carrying the learner's progress on that lab (`progress`, lesson id -> progress; none known reads null).
 */
export const catalogEntryOf = (
    record: CourseRecord,
    labs: ReadonlyMap<string, CourseLabTerms>,
    progress: ReadonlyMap<string, CourseLessonProgressView> = new Map(),
): CourseCatalogEntryView => ({
    courseId: record.id,
    title: englishTitleOf(record),
    summary: { vi: record.summary.vi, en: record.summary.en },
    description: { vi: (record.description ?? record.summary).vi, en: (record.description ?? record.summary).en },
    order: record.order ?? null,
    lessons: record.lessons.map((each) => lessonViewOf(record, each, labs, progress)),
})

/** One course with the system map of its intro. */
export const catalogDetailOf = (
    record: CourseRecord,
    labs: ReadonlyMap<string, CourseLabTerms>,
    progress: ReadonlyMap<string, CourseLessonProgressView> = new Map(),
): CourseCatalogDetailView => ({
    ...catalogEntryOf(record, labs, progress),
    system: {
        nodes: record.system.nodes.map((each) => ({
            id: each.id,
            service: each.service ?? null,
            label: { vi: each.label.vi, en: each.label.en },
            role: { vi: each.role.vi, en: each.role.en },
        })),
        edges: record.system.edges.map((each) => ({ from: each.from, to: each.to })),
    },
})
