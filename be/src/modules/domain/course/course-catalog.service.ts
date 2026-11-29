import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectPrimaryEntityManager } from "@modules/platform/database"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import type {
    CourseCatalogDetailView,
    CourseCatalogEntryView,
    CourseLabTerms,
    CourseLessonProgressView,
} from "./course-catalog.contracts"
import { conceptGraphRecordCheckOf, conceptGraphViewOf } from "./course-concept-graph-record.policy"
import { COURSE_CONCEPT_GRAPH_KEY, type CourseConceptGraphView } from "./course-concept-graph.contracts"
import {
    catalogDetailOf,
    catalogEntryOf,
    catalogOrderCompare,
    labCaseIdsOf,
    labTermsOf,
    lessonProgressOf,
} from "./course-catalog.policy"
import { courseIdValid } from "./course-lab-record.policy"
import { courseRecordCheckOf, type CourseRecord } from "./course-record.policy"
import {
    SELECT_LAB_TERMS,
    SELECT_LEARNER_CASE_MARKS,
    SELECT_LEARNER_LATEST_RUNS,
    SELECT_PUBLISHED_CONCEPT_GRAPH,
    SELECT_PUBLISHED_COURSE,
    SELECT_PUBLISHED_COURSES,
    SELECT_PUBLISHED_LAB_IDS,
} from "./persistence/course.sql"
import type {
    CourseConceptGraphRow,
    CourseCourseRow,
    CourseLabTermsRow,
    CourseLearnerMarkRow,
    CourseLearnerRunRow,
} from "./persistence/course.rows"

/** What the live labs of the lessons named hold for the catalog: each lab's terms and each lab's case ids in order. */
interface CourseLabsHeld {
    /** Lesson id -> the terms of its live lab. */
    readonly terms: ReadonlyMap<string, CourseLabTerms>
    /** Lesson id -> the ids of its live lab's cases, happy then unhappy. */
    readonly cases: ReadonlyMap<string, ReadonlyArray<string>>
}

@Injectable()
/** Reads the course records and the concept graph the seed standard carried in and lists them for any signed-in learner: the catalog is free, only the labs are Premium. */
export class CourseCatalogService {
    constructor(@InjectPrimaryEntityManager() private readonly entityManager: EntityManager) {}

    /**
     * Every live course with its lessons, in the concept graph's teaching order (the record's `order`; a course without one comes last), each
     * lesson marked available when a lab record of it is live and carrying the learner's progress on that lab. A stored record that no
     * longer reads is left out.
     */
    async courses(learnerId: string): Promise<ReadonlyArray<CourseCatalogEntryView>> {
        const rows: Array<CourseCourseRow> = await this.entityManager.query(SELECT_PUBLISHED_COURSES)
        const records = rows.flatMap((row) => {
            const checked = courseRecordCheckOf(row.course_id, row.record)
            return checked.ok ? [checked.record] : []
        })
        const labs = await this.labsOf(records)
        const progress = await this.progressOf(learnerId, labs.cases)
        return records.map((record) => catalogEntryOf(record, labs.terms, progress)).sort(catalogOrderCompare)
    }

    /**
     * One live course with the system map of its intro and the learner's progress on each lab; COURSE_NOT_FOUND for an id that is no slug or
     * has no live record.
     */
    async course(courseId: string, learnerId: string): Promise<CourseCatalogDetailView> {
        if (!courseIdValid(courseId)) throw new CourseError({ code: CourseErrorCode.NotFound })
        const rows: Array<CourseCourseRow> = await this.entityManager.query(SELECT_PUBLISHED_COURSE, [courseId])
        const checked = rows[0] === undefined ? null : courseRecordCheckOf(courseId, rows[0].record)
        if (checked === null || !checked.ok) throw new CourseError({ code: CourseErrorCode.NotFound })
        const labs = await this.labsOf([checked.record])
        return catalogDetailOf(checked.record, labs.terms, await this.progressOf(learnerId, labs.cases))
    }

    /**
     * The concept graph of the catalog (the bubble roadmap): its clusters in drawing order and its bubbles in teaching order, each bubble's
     * lesson joined to the live course that holds it and marked available when a lab record of that lesson is live, as the catalog's lessons
     * are. COURSE_CONCEPT_GRAPH_NOT_FOUND when the seed carried no graph yet or the stored one no longer reads.
     */
    async conceptGraph(): Promise<CourseConceptGraphView> {
        const rows: Array<CourseConceptGraphRow> = await this.entityManager.query(SELECT_PUBLISHED_CONCEPT_GRAPH, [
            COURSE_CONCEPT_GRAPH_KEY,
        ])
        const checked = rows[0] === undefined ? null : conceptGraphRecordCheckOf(COURSE_CONCEPT_GRAPH_KEY, rows[0].record)
        if (checked === null || !checked.ok) throw new CourseError({ code: CourseErrorCode.ConceptGraphNotFound })
        const [courseOf, liveLabs] = await Promise.all([this.courseOfLessons(), this.liveLabIds()])
        return conceptGraphViewOf(checked.record, courseOf, liveLabs)
    }

    /** Lesson id -> the id of the live course whose lessons hold it; a stored course that no longer reads names none. The first course by id wins. */
    private async courseOfLessons(): Promise<ReadonlyMap<string, string>> {
        const rows: Array<CourseCourseRow> = await this.entityManager.query(SELECT_PUBLISHED_COURSES)
        const courseOf = new Map<string, string>()
        for (const row of rows) {
            const checked = courseRecordCheckOf(row.course_id, row.record)
            if (!checked.ok) continue
            for (const lesson of checked.record.lessons) if (!courseOf.has(lesson.id)) courseOf.set(lesson.id, checked.record.id)
        }
        return courseOf
    }

    /** The lesson ids that have a live lab record: the catalog's `available`. */
    private async liveLabIds(): Promise<ReadonlySet<string>> {
        const rows: Array<{ lesson_id: string }> = await this.entityManager.query(SELECT_PUBLISHED_LAB_IDS)
        return new Set(rows.map((row) => row.lesson_id))
    }

    /** The terms and the case ids of the live lab of every lesson the records name; a lesson with no row has no live lab. */
    private async labsOf(records: ReadonlyArray<CourseRecord>): Promise<CourseLabsHeld> {
        const lessonIds = records.flatMap((record) => record.lessons.map((each) => each.id))
        if (lessonIds.length === 0) return { terms: new Map(), cases: new Map() }
        const rows: Array<CourseLabTermsRow> = await this.entityManager.query(SELECT_LAB_TERMS, [lessonIds])
        return {
            terms: new Map(rows.map((row) => [row.lesson_id, labTermsOf(row.allowed_terms)])),
            cases: new Map(rows.map((row) => [row.lesson_id, labCaseIdsOf(row.case_ids)])),
        }
    }

    /**
     * The learner's progress on every live lab named (`cases`, lesson id -> case ids in order): two reads across all of them, the ever-green
     * marks and the newest run of each case, never one read per lesson. No live lab asks nothing.
     */
    private async progressOf(
        learnerId: string,
        cases: ReadonlyMap<string, ReadonlyArray<string>>,
    ): Promise<ReadonlyMap<string, CourseLessonProgressView>> {
        const lessonIds = [...cases.keys()]
        if (lessonIds.length === 0) return new Map()
        const [marks, runs] = (await Promise.all([
            this.entityManager.query(SELECT_LEARNER_CASE_MARKS, [learnerId, lessonIds]),
            this.entityManager.query(SELECT_LEARNER_LATEST_RUNS, [learnerId, lessonIds]),
        ])) as [Array<CourseLearnerMarkRow>, Array<CourseLearnerRunRow>]
        return new Map(
            lessonIds.map((lessonId) => [
                lessonId,
                lessonProgressOf(
                    cases.get(lessonId) ?? [],
                    marks
                        .filter((row) => row.lesson_id === lessonId)
                        .map((row) => ({ caseId: row.case_id, everGreen: row.ever_green })),
                    runs
                        .filter((row) => row.lesson_id === lessonId)
                        .map((row) => ({ caseId: row.case_id, status: row.status })),
                ),
            ]),
        )
    }
}
