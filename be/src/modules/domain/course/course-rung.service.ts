import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import type { CourseCaseResetInput } from "./course-case.contracts"
import { caseEventOfInput } from "@modules/platform/relay-protocol"
import type { CoursePredicted } from "./course-lab.contracts"
import {
    taskNamesLesson,
    type CourseCasePredictParams,
    type CourseCaseResetParams,
    type CourseCaseUploadInput,
    type CourseCaseUploadReceipt,
} from "./course-case-upload.mapper"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { CourseCaseService } from "./course-case.service"
import { CourseLabService } from "./course-lab.service"
import {
    diffDecisionOf,
    rungFileOf,
    rungOfSpan,
    rungSpanOf,
    type CourseRungFile,
    type CourseRungSpan,
} from "./course-rung.policy"
import type { CourseLabRecord } from "./course-lab-record.policy"
import { CourseCaseMarkEntity } from "./persistence/entities/course-case-mark.entity"

/** Named interface wrapper for a case reset event. */

/** The span of a case, or the error that says why the case has none: an unknown case, or one without a reference rung. */
const spanOrThrow = (record: CourseLabRecord, caseId: string): CourseRungSpan => {
    const read = rungSpanOf(record, caseId)
    if (read.kind === "no-case") throw new CourseError({ code: CourseErrorCode.CaseNotFound })
    if (read.kind === "no-rung") throw new CourseError({ code: CourseErrorCode.RungNotFound })
    return read.span
}

@Injectable()
/**
 * The ladder rungs of a lab, one learner file at a time, for a paired device (course-rung.policy.ts says why the ladder is not shipped).
 * The diff serves a case's two rungs only once the server holds the case's ever-green mark for the learner; the reset serves the case's
 * own rung at any time and records it as the `case.reset` it is. Both read the lab as the learner may (Premium, like the lab itself).
 */
export class CourseRungService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        private readonly labs: CourseLabService,
        private readonly cases: CourseCaseService,
    ) {}

    /**
     * One rung of a case's reference diff: the rung before its fix or its own rung, named by tag. COURSE_RUNG_LOCKED until the server
     * recorded the case green for this learner (an uploaded green run of an open case); COURSE_RUNG_NOT_FOUND for any other tag, so a
     * later rung is never reachable through an earlier, solved case.
     */
    async diffRung(learnerId: string, lessonId: string, caseId: string, tag: string): Promise<CourseRungFile> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const span = spanOrThrow(lab.record, caseId)
        const marks = await this.entityManager.find(CourseCaseMarkEntity, {
            where: { learnerId, lessonId },
            take: LIST_ROWS_MAX,
        })
        const everGreen = marks.some((mark) => mark.caseId === caseId && mark.everGreen)
        const decision = diffDecisionOf(span, tag, everGreen)
        if (decision === "not-found") throw new CourseError({ code: CourseErrorCode.RungNotFound })
        if (decision === "locked") throw new CourseError({ code: CourseErrorCode.RungLocked })
        return rungFileOf(lab.record, rungOfSpan(span, tag))
    }

    /**
     * The reset of a stuck learner: the case's own rung, always allowed (a learner must never be left stuck), and recorded first as the
     * `case.reset` the relay already reports, with the branch the learner's own attempt was kept on. The record comes before the file:
     * a learner who holds the reference rung is always one the lesson page can show as having reset.
     */
    async resetTo(learnerId: string, event: CourseCaseResetInput): Promise<CourseRungFile> {
        const lab = await this.labs.readable(learnerId, event.lessonId)
        const span = spanOrThrow(lab.record, event.caseId)
        await this.cases.recordReset(learnerId, event)
        return rungFileOf(lab.record, span.reference)
    }

    /** Validates a relay `case.reset` upload input and resets the learner to the case's reference rung. */
    resetFromInput(params: CourseCaseResetParams): Promise<CourseRungFile> {
        const read = caseEventOfInput("relayLabCaseReset", params.input)
        if (read.kind === "invalid" || read.event.type !== "case.reset" || !taskNamesLesson(read.taskId, read.event)) {
            throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        }
        return this.resetTo(params.learnerId, read.event)
    }

    /** Stores a learner's case prediction, normalizing omitted optionId to null. */
    predictCase(params: CourseCasePredictParams): Promise<CoursePredicted> {
        return this.cases.predict(params.learnerId, params.lessonId, params.caseId, params.optionId ?? null)
    }

    /** Validates a relay protocol upload input and records the corresponding case event idempotently. */
    async uploadFromInput(params: CourseCaseUploadInput): Promise<CourseCaseUploadReceipt> {
        const { learnerId, mutation, input } = params
        const read = caseEventOfInput(mutation, input)
        if (read.kind === "invalid" || !taskNamesLesson(read.taskId, read.event)) {
            throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        }
        const { event, eventId } = read
        if (event.type === "case.result") await this.cases.recordCaseResult(learnerId, eventId, event)
        else if (event.type === "case.hint") await this.cases.recordHint(learnerId, event)
        else if (event.type === "case.trace") await this.cases.recordCaseTrace(learnerId, event)
        else await this.cases.recordReset(learnerId, event)
        return { eventId, accepted: true }
    }
}
