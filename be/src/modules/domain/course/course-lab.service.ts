import { Injectable, Optional } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { LessonEntitlementService } from "@modules/domain/lesson"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { lessonViewOf } from "./course-case.policy"
import { latestRunsByCase, toCaseMark } from "./course-case-state.policy"
import type { CourseLessonView, CourseLocale } from "./course-lab.contracts"
import { courseIdValid, courseLabCheckOf, type CourseLabRecord } from "./course-lab-record.policy"
import { conceptGraphFreeLessonsOf, conceptGraphRecordCheckOf } from "./course-concept-graph-record.policy"
import { COURSE_CONCEPT_GRAPH_KEY } from "./course-concept-graph.contracts"
import { CourseCaseMarkEntity } from "./persistence/entities/course-case-mark.entity"
import { CourseCaseRunEntity } from "./persistence/entities/course-case-run.entity"
import { CourseConceptGraphEntity } from "./persistence/entities/course-concept-graph.entity"
import { CourseLabEntity } from "./persistence/entities/course-lab.entity"

/** The Essentials part the lab belongs to: hands-on work beyond the free part, so it needs what that part needs (Premium by default). */
export const COURSE_ESSENTIAL_PART = "4-apply"

/** The live lab of a lesson: its version label and its validated record. */
export interface CourseLabLive {
    /** The version label. */
    readonly version: string
    /** The record. */
    readonly record: CourseLabRecord
}

/** Optional live lab result. */
export type OptionalCourseLabLive = CourseLabLive | null

@Injectable()
/** Reads the lab@2 records the seed standard carried in and projects them for the web, hint by hint, for the signed-in learner. */
export class CourseLabService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @Optional() private readonly entitlements?: LessonEntitlementService,
    ) {}

    /** The live lab of a lesson, or null when the lesson has none. */
    async live(lessonId: string): Promise<OptionalCourseLabLive> {
        if (!courseIdValid(lessonId)) return null
        const row = await this.entityManager.findOne(CourseLabEntity, {
            where: { lessonId, published: true },
        })
        if (row === null) return null
        const checked = courseLabCheckOf(lessonId, row.record)
        return checked.ok ? { version: row.version, record: checked.record } : null
    }

    /**
     * True when the lesson's concept stands in a cluster the live concept graph marks `free` (owner 2026-11-29): its lab is open to every
     * signed-in learner. No graph live, a stored graph that no longer reads, or a lesson the graph does not place in a free cluster is false.
     */
    async free(lessonId: string): Promise<boolean> {
        if (!courseIdValid(lessonId)) return false
        const row = await this.entityManager.findOne(CourseConceptGraphEntity, {
            where: { graphId: COURSE_CONCEPT_GRAPH_KEY, published: true },
        })
        const checked = row === null ? null : conceptGraphRecordCheckOf(COURSE_CONCEPT_GRAPH_KEY, row.record)
        return checked !== null && checked.ok && conceptGraphFreeLessonsOf(checked.record).has(lessonId)
    }

    /**
     * The one gate of every lab door (the web doors through `readable`): the learner may open the
     * lab when they hold Premium or when the lesson is free by the concept graph. Premium is asked first, so a Premium learner never reads the graph.
     */
    async mayOpen(learnerId: string, lessonId: string): Promise<boolean> {
        if ((await this.entitlements?.hasActiveEntitlement(learnerId)) === true) return true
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
    async lessonView(learnerId: string, lessonId: string, locale: string): Promise<CourseLessonView> {
        const resolvedLocale: CourseLocale = locale === "en" ? "en" : "vi"
        const lab = await this.readable(learnerId, lessonId)
        const [markRows, runRows] = await Promise.all([
            this.entityManager.find(CourseCaseMarkEntity, {
                where: { learnerId, lessonId },
                take: LIST_ROWS_MAX,
            }),
            this.entityManager.find(CourseCaseRunEntity, {
                where: { learnerId, lessonId },
                order: { ranAt: "DESC", createdAt: "DESC" },
                take: LIST_ROWS_MAX,
            }),
        ])
        const marks = markRows.map((row) => toCaseMark(row))
        const runs = latestRunsByCase(runRows)
        return lessonViewOf(lab.record, lab.version, marks, resolvedLocale, new Set(runs.map((run) => run.caseId)))
    }
}
