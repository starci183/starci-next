/** The `schema` of a course record of the seed standard, when a record names it. */
export const COURSE_COURSE_SCHEMA = "starci-next-seed-standard/essentials-course@1"

/** A text of the catalog in both languages. */
export type CourseBilingual = {
    /** The Vietnamese wording, shown to learners who read Vietnamese. */
    readonly vi: string
    /** The English wording, shown to learners who read English. */
    readonly en: string
}

/**
 * Where the learner stands on a lesson (owner 2026-11-29): `NOT_STARTED` before any stored run of a case of its lab, `DONE` once every case is
 * green on its newest run in an open case (the server's submit gate, the same count the lesson's lab card shows), `IN_PROGRESS` between.
 */
export type CourseLessonProgressState = "NOT_STARTED" | "IN_PROGRESS" | "DONE"

/** The learner's progress on the lab of one lesson, from the stored runs and marks only. */
export interface CourseLessonProgressView {
    /** Not started, in progress or done. */
    readonly state: CourseLessonProgressState
    /** The cases green on their newest run, each in an open case. */
    readonly passed: number
    /** Every case of the live lab, happy and unhappy. */
    readonly total: number
}

/** One lesson of a course as the catalog lists it. */
export interface CourseCatalogLessonView {
    /** The lesson id, the key of its lab record. */
    readonly lessonId: string
    /** The concept the lesson teaches. */
    readonly concept: string
    /** The concept as the lab record words it (its allowed term), or the concept id when the lab has none. */
    readonly conceptTerm: string
    /** The lesson title, English in both languages: the course's English title when the course has this one lesson, else the concept term. */
    readonly title: CourseBilingual
    /** Whether a lab record of the lesson is live. */
    readonly available: boolean
    /** The signed-in learner's progress on its lab; null when the lesson has no live lab. */
    readonly progress: CourseLessonProgressView | null
}

/** One course as the catalog lists it. */
export interface CourseCatalogEntryView {
    /** The course id, the key of its record. */
    readonly courseId: string
    /** The course title. */
    readonly title: CourseBilingual
    /** What the course is about. */
    readonly summary: CourseBilingual
    /** The one sentence of what the concept does (lessons.md §1), the caption of the catalog row; the summary when the record has none. */
    readonly description: CourseBilingual
    /** The course's place in the concept graph's teaching order (1-based); null when the record carries none, which lists it last. */
    readonly order: number | null
    /** Its lessons in teaching order. */
    readonly lessons: ReadonlyArray<CourseCatalogLessonView>
}

/** One service of the course's system map. */
export interface CourseSystemNodeView {
    /** The node id. */
    readonly id: string
    /** The service the node stands for; null for a node that is not one of the lab's services (a database the lesson draws). */
    readonly service: string | null
    /** The node name. */
    readonly label: CourseBilingual
    /** What the node does. */
    readonly role: CourseBilingual
}

/** One call between two nodes of the system map. */
export interface CourseSystemEdgeView {
    /** The calling node. */
    readonly from: string
    /** The called node. */
    readonly to: string
}

/** The system map of a course's intro. */
export interface CourseSystemMapView {
    /** The services and databases the map draws, one entry per node. */
    readonly nodes: ReadonlyArray<CourseSystemNodeView>
    /** The calls the map draws between its nodes, as arrows from the caller to the callee. */
    readonly edges: ReadonlyArray<CourseSystemEdgeView>
}

/** One course with the system map of its intro. */
export interface CourseCatalogDetailView extends CourseCatalogEntryView {
    /** The system the lessons grow. */
    readonly system: CourseSystemMapView
}

/** One allowed term entry of a lab record. */
export interface CourseLabTermEntry {
    /** The concept id this term names, matched against a lesson's concept to pick its wording. */
    readonly id: string
    /** The learner-facing word for the concept, shown in place of the bare concept id. */
    readonly term: string
}

/** What a lab record contributes to the catalog: the terms its words may name. */
export type CourseLabTerms = ReadonlyArray<CourseLabTermEntry>

