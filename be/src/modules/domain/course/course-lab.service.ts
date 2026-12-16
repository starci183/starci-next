import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { DEFAULT_ESSENTIAL_FREE_PARTS } from "@modules/domain/entitlement"
import { LearnerEntitlementsProjection } from "@modules/projections/learner-entitlements"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { caseMarksOf, latestRunsOf } from "./course-case.reader"
import { lessonViewOf } from "./course-case.policy"
import type { CourseLessonView, CourseLocale } from "./course-lab.contracts"
import { courseIdValid, courseLabCheckOf, type CourseLabRecord } from "./course-lab-record.policy"
import { conceptGraphFreeLessonsOf, conceptGraphRecordCheckOf } from "./course-concept-graph-record.policy"
import { COURSE_CONCEPT_GRAPH_KEY } from "./course-concept-graph.contracts"
import { SELECT_PUBLISHED_CONCEPT_GRAPH, SELECT_PUBLISHED_LAB } from "./persistence/course.sql"
import type { CourseConceptGraphRow, CourseLabRow } from "./persistence/course.rows"

/** The Essentials part the lab belongs to: hands-on work beyond the free part, so it needs what that part needs (Premium by default). */
export const COURSE_ESSENTIAL_PART = "4-apply"

/** The live lab of a lesson: its version label and its validated record. */
export interface CourseLabLive {
    /** The version label. */
    readonly version: string
    /** The record. */
    readonly record: CourseLabRecord
}

@Injectable()
/** Reads the lab@2 records the seed standard carried in and projects them for the web, hint by hint, for the signed-in learner. */
export class CourseLabService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        private readonly entitlements: LearnerEntitlementsProjection,
    ) {}

    /** The live lab of a lesson, or null when the lesson has none. */
    async live(lessonId: string): Promise<CourseLabLive | null> {
        if (!courseIdValid(lessonId)) return null
        const rows: Array<CourseLabRow> = await this.entityManager.query(SELECT_PUBLISHED_LAB, [lessonId])
        const row = rows[0]
        if (row === undefined) return null
        const checked = courseLabCheckOf(lessonId, row.record)
        return checked.ok ? { version: row.version, record: checked.record } : null
    }

    /**
     * True when the lesson's concept stands in a cluster the live concept graph marks `free` (owner 2026-11-29): its lab is open to every
     * signed-in learner. No graph live, a stored graph that no longer reads, or a lesson the graph does not place in a free cluster is false.
     */
    async free(lessonId: string): Promise<boolean> {
        if (!courseIdValid(lessonId)) return false
        const rows: Array<CourseConceptGraphRow> = await this.entityManager.query(SELECT_PUBLISHED_CONCEPT_GRAPH, [
            COURSE_CONCEPT_GRAPH_KEY,
        ])
        const checked =
            rows[0] === undefined ? null : conceptGraphRecordCheckOf(COURSE_CONCEPT_GRAPH_KEY, rows[0].record)
        return checked !== null && checked.ok && conceptGraphFreeLessonsOf(checked.record).has(lessonId)
    }

    /**
     * The one gate of every lab door (the web doors through `readable`, the relay through the lab contract port): the learner may open the
     * lab when its part is theirs by the entitlement question (Premium, or a part the setting frees) or when the lesson is free by the
     * concept graph. Premium is asked first, so a Premium learner never reads the graph.
     */
    async mayOpen(learnerId: string, lessonId: string): Promise<boolean> {
        if (
            DEFAULT_ESSENTIAL_FREE_PARTS.includes(COURSE_ESSENTIAL_PART) ||
            (await this.entitlements.getHasActiveEntitlement(learnerId))
        )
            return true
        return this.free(lessonId)
    }

    /** The live lab for a learner who may read it: a slug id, then the gate (`mayOpen`: Premium or a free lesson), then the record. */
    async readable(learnerId: string, lessonId: string): Promise<CourseLabLive> {
        if (!courseIdValid(lessonId)) throw new CourseError({ code: CourseErrorCode.LessonNotFound })
        if (!(await this.mayOpen(learnerId, lessonId))) throw new CourseError({ code: CourseErrorCode.PremiumRequired })
        const lab = await this.live(lessonId)
        if (lab === null) throw new CourseError({ code: CourseErrorCode.LessonNotFound })
        return lab
    }

    /** The lab as the web may see it, with the hint texts of the levels this learner opened and no others. */
    async lessonView(learnerId: string, lessonId: string, locale: CourseLocale): Promise<CourseLessonView> {
        const lab = await this.readable(learnerId, lessonId)
        const [marks, runs] = await Promise.all([
            caseMarksOf(this.entityManager, learnerId, lessonId),
            latestRunsOf(this.entityManager, learnerId, lessonId),
        ])
        return lessonViewOf(lab.record, lab.version, marks, locale, new Set(runs.map((run) => run.caseId)))
    }
}
