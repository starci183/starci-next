import type {
    CourseCaseSpecView,
    CourseEndpointView,
    CourseFocusView,
    CourseHookView,
    CourseProductionView,
    CourseReferenceView,
    CourseStackView,
    CourseText,
} from "./course-lab.contracts"
import type { CourseLabRecord } from "./course-lab-record.policy"
import { recordReferenceViewOf, referenceViewOf } from "./course-reference.policy"

/** A text of the record in both languages, the English one optional. */
export interface RecordText {
    /** Vietnamese text, always present in the record. */
    readonly vi: string
    /** English text, or undefined when the record carries none (the view then shows it as missing). */
    readonly en?: string | undefined
}

/** One option of a prediction question in the record. */
export interface CasePredictOption {
    /** Option id that the learner's stored choice refers to. */
    readonly id: string
    /** Option label in both languages, as the record gives it. */
    readonly text: RecordText
}

/** Focus file and line numbers in the record. */
export interface RecordFocus {
    /** Path of the learner file the case checks, relative to the lab. */
    readonly file: string
    /** 1-based line numbers of that file the case focuses on. */
    readonly lines: ReadonlyArray<number>
}

/** Endpoint method and path in the record. */
export interface RecordEndpoint {
    /** HTTP method of the endpoint, such as GET or POST. */
    readonly method: string
    /** Route path of the endpoint, as the service serves it. */
    readonly path: string
}

/** Line span excerpt in a learner file entry. */
export interface RecordExcerpt {
    /** First 1-based line of the excerpt, inclusive. */
    readonly from: number
    /** Last 1-based line of the excerpt, inclusive. */
    readonly to: number
}

/** Line mark in a learner file entry. */
export interface RecordMark {
    /** 1-based line of the learner file that the mark points at. */
    readonly line: number
    /** Order number of the request that line sends, as the architecture numbers its requests. */
    readonly request: number
}

/** Converts a record text to a CourseText view. */
export const courseTextOf = (value: RecordText): CourseText => ({
    vi: value.vi,
    en: value.en ?? null,
})

/** Converts an optional record text to a CourseText view or null. */
export const optionalCourseTextOf = (value: RecordText | undefined): CourseText | null =>
    value === undefined ? null : courseTextOf(value)

/** Converts chaos key-values to CourseCaseSpecView chaos list. */
export const chaosEntriesOf = (chaos: Readonly<Record<string, string | number | boolean>>): CourseCaseSpecView["chaos"] =>
    Object.entries(chaos).map(([key, value]) => ({ key, value: String(value) }))

/** Converts an optional focus entry to a CourseFocusView or null. */
export const focusViewOf = (focus: RecordFocus | undefined): CourseFocusView | null =>
    focus === undefined ? null : { file: focus.file, lines: [...focus.lines] }

/** Converts an optional endpoint to a CourseEndpointView or null. */
export const endpointViewOf = (value: RecordEndpoint | null | undefined): CourseEndpointView | null =>
    value === null || value === undefined ? null : { method: value.method, path: value.path }

/** Projects the stack section of a lab record. */
export const stackViewOf = (record: CourseLabRecord): CourseStackView => ({
    language: record.stack.language,
    runtime: record.stack.runtime,
    test: record.stack.test,
    host: record.stack.host ?? null,
    services: record.stack.services.map((each) => ({
        id: each.id,
        port: each.port,
        db: each.db ?? null,
        uses: each.uses,
        role: courseTextOf(each.role),
        icon: each.icon ?? null,
    })),
    deps: record.stack.deps.map((each) => ({
        id: each.id,
        image: each.image,
        role: courseTextOf(each.role),
        icon: each.icon ?? null,
    })),
})

/** Projects the hook section of a lab record. */
export const hookViewOf = (record: CourseLabRecord): CourseHookView | null =>
    record.hook === undefined
        ? null
        : {
              title: optionalCourseTextOf(record.hook.title),
              when: optionalCourseTextOf(record.hook.when),
              asker: optionalCourseTextOf(record.hook.asker),
              scene: courseTextOf(record.hook.scene),
              question: courseTextOf(record.hook.question),
              stuck: courseTextOf(record.hook.stuck),
              pushback: optionalCourseTextOf(record.hook.pushback),
              promise: courseTextOf(record.hook.promise),
          }

/** Projects the production comparison repositories when named. */
export const productionViewsOf = (
    record: CourseLabRecord,
    isNamed: boolean,
): ReadonlyArray<CourseProductionView> =>
    (isNamed ? (record.production ?? []) : []).map((repo) => ({
        repo: repo.repo,
        lang: repo.lang,
        checked: repo.checked ?? null,
        files: repo.files.map((file) => ({ path: file.path, url: file.url })),
        shows: Object.entries(repo.shows).map(([caseId, value]) => ({ caseId, value })),
        note: courseTextOf(repo.note),
    }))

/** Projects the reference repository view for a lab record. */
export const lessonReferenceViewOf = (record: CourseLabRecord, isNamed: boolean): CourseReferenceView | null => {
    const unhappyIds = record.unhappy.map((each) => each.id)
    return record.reference === undefined
        ? referenceViewOf(record.lessonId, unhappyIds, isNamed)
        : recordReferenceViewOf(record.reference, record.lessonId, unhappyIds, isNamed)
}
