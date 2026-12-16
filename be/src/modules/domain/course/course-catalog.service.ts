import { Injectable } from "@nestjs/common"
import { In, type EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { isRecord } from "@modules/platform/primitives"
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
import { CourseCaseMarkEntity } from "./persistence/entities/course-case-mark.entity"
import { CourseCaseRunEntity } from "./persistence/entities/course-case-run.entity"
import { CourseConceptGraphEntity } from "./persistence/entities/course-concept-graph.entity"
import { CourseCourseEntity } from "./persistence/entities/course-course.entity"
import { CourseLabEntity } from "./persistence/entities/course-lab.entity"

/** What the live labs of the lessons named hold for the catalog: each lab's terms and each lab's case ids in order. */
interface CourseLabsHeld {
    /** Lesson id -> the terms of its live lab. */
    readonly terms: ReadonlyMap<string, CourseLabTerms>
    /** Lesson id -> the ids of its live lab's cases, happy then unhappy. */
    readonly cases: ReadonlyMap<string, ReadonlyArray<string>>
}

const recordCaseIdsOf = (record: Record<string, unknown>): ReadonlyArray<string> => {
    const happy: ReadonlyArray<unknown> = Array.isArray(record.happy) ? record.happy : []
    const unhappy: ReadonlyArray<unknown> = Array.isArray(record.unhappy) ? record.unhappy : []
    const ids = [...happy, ...unhappy].flatMap((item) => (isRecord(item) && typeof item.id === "string" ? [item.id] : []))
    return labCaseIdsOf(ids)
}

@Injectable()
/** Reads the course records and the concept graph the seed standard carried in and lists them for any signed-in learner: the catalog is free, only the labs are Premium. */
export class CourseCatalogService {
    constructor(@InjectEntityManagerOf("core") private readonly entityManager: EntityManager) {}

    /**
     * Every live course with its lessons, in the concept graph's teaching order (the record's `order`; a course without one comes last), each
     * lesson marked available when a lab record of it is live and carrying the learner's progress on that lab. A stored record that no
     * longer reads is left out.
     */
    async courses(learnerId: string): Promise<ReadonlyArray<CourseCatalogEntryView>> {
        const rows = await this.entityManager.find(CourseCourseEntity, {
            where: { published: true },
            order: { courseId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        const records = rows.flatMap((row) => {
            const checked = courseRecordCheckOf(row.courseId, row.record)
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
        const row = await this.entityManager.findOne(CourseCourseEntity, {
            where: { courseId, published: true },
        })
        const checked = row === null ? null : courseRecordCheckOf(courseId, row.record)
        if (!checked?.ok) throw new CourseError({ code: CourseErrorCode.NotFound })
        const labs = await this.labsOf([checked.record])
        return catalogDetailOf(checked.record, labs.terms, await this.progressOf(learnerId, labs.cases))
    }

    /**
     * The concept graph of the catalog (the bubble roadmap): its clusters in drawing order and its bubbles in teaching order, each bubble's
     * lesson joined to the live course that holds it and marked available when a lab record of that lesson is live, as the catalog's lessons
     * are. COURSE_CONCEPT_GRAPH_NOT_FOUND when the seed carried no graph yet or the stored one no longer reads.
     */
    async conceptGraph(): Promise<CourseConceptGraphView> {
        const row = await this.entityManager.findOne(CourseConceptGraphEntity, {
            where: { graphId: COURSE_CONCEPT_GRAPH_KEY, published: true },
        })
        const checked = row === null ? null : conceptGraphRecordCheckOf(COURSE_CONCEPT_GRAPH_KEY, row.record)
        if (!checked?.ok) throw new CourseError({ code: CourseErrorCode.ConceptGraphNotFound })
        const [courseOf, liveLabs] = await Promise.all([this.courseOfLessons(), this.liveLabIds()])
        return conceptGraphViewOf(checked.record, courseOf, liveLabs)
    }

    /** Lesson id -> the id of the live course whose lessons hold it; a stored course that no longer reads names none. The first course by id wins. */
    private async courseOfLessons(): Promise<ReadonlyMap<string, string>> {
        const rows = await this.entityManager.find(CourseCourseEntity, {
            where: { published: true },
            order: { courseId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        const courseOf = new Map<string, string>()
        for (const row of rows) {
            const checked = courseRecordCheckOf(row.courseId, row.record)
            if (!checked.ok) continue
            for (const lesson of checked.record.lessons) if (!courseOf.has(lesson.id)) courseOf.set(lesson.id, checked.record.id)
        }
        return courseOf
    }

    /** The lesson ids that have a live lab record: the catalog's `available`. */
    private async liveLabIds(): Promise<ReadonlySet<string>> {
        const rows = await this.entityManager.find(CourseLabEntity, {
            where: { published: true },
            select: ["lessonId"],
            take: LIST_ROWS_MAX,
        })
        return new Set(rows.map((row) => row.lessonId))
    }

    /** The terms and the case ids of the live lab of every lesson the records name; a lesson with no row has no live lab. */
    private async labsOf(records: ReadonlyArray<CourseRecord>): Promise<CourseLabsHeld> {
        const lessonIds = records.flatMap((record) => record.lessons.map((each) => each.id))
        if (lessonIds.length === 0) return { terms: new Map(), cases: new Map() }
        const rows = await this.entityManager.find(CourseLabEntity, {
            where: { lessonId: In(lessonIds), published: true },
            take: LIST_ROWS_MAX,
        })
        return {
            terms: new Map(rows.map((row) => [row.lessonId, labTermsOf(row.record.allowedTerms)])),
            cases: new Map(rows.map((row) => [row.lessonId, recordCaseIdsOf(row.record)])),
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
        const [marks, runRows] = await Promise.all([
            this.entityManager.find(CourseCaseMarkEntity, {
                where: { learnerId, lessonId: In(lessonIds) },
                take: LIST_ROWS_MAX,
            }),
            this.entityManager.find(CourseCaseRunEntity, {
                where: { learnerId, lessonId: In(lessonIds) },
                order: { ranAt: "DESC", createdAt: "DESC" },
                take: LIST_ROWS_MAX,
            }),
        ])
        const latestRuns: Array<CourseCaseRunEntity> = []
        const seenRun = new Set<string>()
        for (const run of runRows) {
            const key = `${run.lessonId}:${run.caseId}`
            if (seenRun.has(key)) continue
            seenRun.add(key)
            latestRuns.push(run)
        }
        return new Map(
            lessonIds.map((lessonId) => [
                lessonId,
                lessonProgressOf(
                    cases.get(lessonId) ?? [],
                    marks
                        .filter((row) => row.lessonId === lessonId)
                        .map((row) => ({ caseId: row.caseId, everGreen: row.everGreen })),
                    latestRuns
                        .filter((row) => row.lessonId === lessonId)
                        .map((row) => ({ caseId: row.caseId, status: row.status })),
                ),
            ]),
        )
    }
}
