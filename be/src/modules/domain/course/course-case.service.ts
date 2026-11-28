import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectPrimaryEntityManager } from "@modules/platform/database"
import type { CaseHintEvent, CaseResetEvent, CaseResultEvent, CaseTraceEvent } from "@modules/platform/relay-protocol"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import {
    caseOrderOf,
    caseRunEventIdOf,
    caseRunsOfUpload,
    casesViewOf,
    hintDecisionOf,
    hintLockedOf,
    hintTextOf,
    predictionsViewOf,
    unlockedIdsOf,
    type CaseMark,
    type CaseRef,
    type UploadedCaseRun,
} from "./course-case.policy"
import { caseMarksOf, latestRunsOf } from "./course-case.reader"
import type {
    CourseCasesView,
    CourseCaseTraceView,
    CourseHintOpened,
    CourseLocale,
    CoursePredicted,
    CoursePredictionsView,
    CourseSolutionOpened,
    CourseUploadReceipt,
} from "./course-lab.contracts"
import { CourseLabService, type CourseLabLive } from "./course-lab.service"
import {
    INSERT_CASE_RUN,
    LOCK_COURSE_LAB,
    MARK_CASE_GREEN,
    MARK_CASE_HINT,
    MARK_CASE_PREDICTION,
    MARK_CASE_RESET,
    MARK_CASE_SOLUTION,
    SELECT_CASE_TRACE,
    UPSERT_CASE_TRACE,
} from "./persistence/course.sql"
import type { CourseCaseTraceRow } from "./persistence/course.rows"

/** The case of a lab a request names, or CASE_NOT_FOUND. */
const refOf = (order: ReadonlyArray<CaseRef>, caseId: string): CaseRef => {
    const ref = order.find((each) => each.caseId === caseId)
    if (ref === undefined) throw new CourseError({ code: CourseErrorCode.CaseNotFound })
    return ref
}

/**
 * The parameters of one stored run of an upload. The named case keeps the upload's failure, chaos and `upTo`; a case before it carries
 * the run's facts and its own status, with a short failure line when it was not green, so the page never shows red without a reason.
 */
const runParamsOf = (
    learnerId: string,
    eventId: string,
    event: CaseResultEvent,
    run: UploadedCaseRun,
    now: Date,
): Array<unknown> => {
    const { caseId, status } = run
    const named = caseId === event.caseId
    const failed = named
        ? event.failed
        : // The learner reads this line on the page in Vietnamese IT words (owner 2026-11-28: no English sentence in a result).
          { invariant: null, message: `Ca này chưa qua trong lần chạy tới ca ${event.caseId}. Chạy riêng starci-relay case run ${caseId} để xem lý do.` }
    return [
        learnerId,
        event.lessonId,
        caseId,
        run.kind,
        status,
        event.ranAt,
        event.durationMs,
        event.learnerCommit,
        JSON.stringify(named ? event.chaos : {}),
        JSON.stringify(named ? event.upTo : []),
        status === "green" || failed === undefined ? null : JSON.stringify(failed),
        eventId,
        now,
    ]
}

/** The hint levels the learner opened on one case. */
const openedOf = (marks: ReadonlyArray<CaseMark>, caseId: string): number =>
    marks.find((mark) => mark.caseId === caseId)?.hintsOpened ?? 0

@Injectable()
/**
 * The learner's state in a lab: which cases are open, the hints they opened and the runs their machine uploaded. A write is stored
 * before anything is shown next and a resend changes nothing twice (conventions rule 5); every write of one learner's lab runs under
 * one lock, so two uploads never decide an unlock on the same marks.
 */
export class CourseCaseService {
    constructor(
        @InjectPrimaryEntityManager() private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        private readonly labs: CourseLabService,
    ) {}

    /** Every case of the lab in order with its status, hints, diff and reset for the learner, and the case to work on now. */
    async cases(learnerId: string, lessonId: string): Promise<CourseCasesView> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const [marks, runs] = await Promise.all([
            caseMarksOf(this.entityManager, learnerId, lessonId),
            latestRunsOf(this.entityManager, learnerId, lessonId),
        ])
        return casesViewOf(caseOrderOf(lab.record), marks, runs)
    }

    /**
     * The timeline of the newest red run of one case, or null when the machine uploaded none. It is its own read (never part of the lesson
     * door), and it only answers for a case of the lab the learner may read; the page shows it only while its `ranAt` is the case's newest run.
     */
    async caseTrace(learnerId: string, lessonId: string, caseId: string): Promise<CourseCaseTraceView | null> {
        const lab = await this.labs.readable(learnerId, lessonId)
        refOf(caseOrderOf(lab.record), caseId)
        const rows: Array<CourseCaseTraceRow> = await this.entityManager.query(SELECT_CASE_TRACE, [learnerId, lessonId, caseId])
        const row = rows[0]
        if (row === undefined) return null
        return {
            caseId: row.case_id,
            ranAt: row.ran_at.toISOString(),
            events: row.events.map((event) => ({
                atMs: event.atMs,
                service: event.service,
                kind: event.kind,
                text: event.text,
                amount: event.amount ?? null,
                status: event.status ?? null,
                failed: event.failed === true,
            })),
        }
    }

    /** The prediction of every case that asks one: the question and options now, the real outcome once the case ran. */
    async predictions(learnerId: string, lessonId: string, locale: CourseLocale): Promise<CoursePredictionsView> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const [marks, runs] = await Promise.all([
            caseMarksOf(this.entityManager, learnerId, lessonId),
            latestRunsOf(this.entityManager, learnerId, lessonId),
        ])
        return predictionsViewOf(caseOrderOf(lab.record), marks, runs, locale)
    }

    /**
     * Stores what the learner predicted before the first run of an open case: one of the case's option ids, or null to skip the question.
     * The first answer stays (a second call answers it again, unchanged), and a case that already ran refuses: the prediction is made
     * before the result is seen. Never blocks a run: the run command does not read it.
     */
    async predict(
        learnerId: string,
        lessonId: string,
        caseId: string,
        optionId: string | null,
    ): Promise<CoursePredicted> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const order = caseOrderOf(lab.record)
        const ref = refOf(order, caseId)
        const { predict } = ref
        if (predict === undefined || (optionId !== null && !predict.options.some((each) => each.id === optionId)))
            throw new CourseError({ code: CourseErrorCode.PredictNotFound })
        return this.entityManager.transaction(async (manager) => {
            await manager.query(LOCK_COURSE_LAB, [learnerId, lessonId])
            const marks = await caseMarksOf(manager, learnerId, lessonId)
            if (!unlockedIdsOf(order, marks).has(ref.caseId)) throw new CourseError({ code: CourseErrorCode.CaseLocked })
            const kept = marks.find((mark) => mark.caseId === ref.caseId)?.predictedOption ?? null
            if (kept !== null) return { caseId, chosen: kept === "" ? null : kept }
            const runs = await latestRunsOf(manager, learnerId, lessonId)
            if (runs.some((run) => run.caseId === ref.caseId)) throw new CourseError({ code: CourseErrorCode.PredictClosed })
            await manager.query(MARK_CASE_PREDICTION, [learnerId, lessonId, ref.caseId, optionId ?? "", this.clock.now()])
            return { caseId, chosen: optionId }
        })
    }

    /** Opens hint `level` of a case: only on an open case, after the level below and after a run made since it; an open level answers again unchanged. */
    async openHint(
        learnerId: string,
        lessonId: string,
        caseId: string,
        level: number,
        locale: CourseLocale,
    ): Promise<CourseHintOpened> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const ref = refOf(caseOrderOf(lab.record), caseId)
        await this.entityManager.transaction(async (manager) => {
            await manager.query(LOCK_COURSE_LAB, [learnerId, lessonId])
            await this.openLevel(manager, learnerId, lessonId, lab, ref, level, CourseErrorCode.HintNotFound)
        })
        const hint = ref.hints[level - 1]
        if (hint === undefined) throw new CourseError({ code: CourseErrorCode.HintNotFound })
        return { caseId, level, text: hintTextOf(hint, locale) }
    }

    /**
     * Records that the learner pressed "Kẹt quá? Xem lời giải" on an open case, so its before-and-after block is revealed (owner
     * 2026-11-28). A locked case refuses; a second press changes nothing (the mark never goes back to unopened).
     */
    async openSolution(learnerId: string, lessonId: string, caseId: string): Promise<CourseSolutionOpened> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const order = caseOrderOf(lab.record)
        const ref = refOf(order, caseId)
        await this.entityManager.transaction(async (manager) => {
            await manager.query(LOCK_COURSE_LAB, [learnerId, lessonId])
            const marks = await caseMarksOf(manager, learnerId, lessonId)
            if (!unlockedIdsOf(order, marks).has(ref.caseId)) throw new CourseError({ code: CourseErrorCode.CaseLocked })
            if (marks.some((mark) => mark.caseId === ref.caseId && mark.solutionOpened)) return
            await manager.query(MARK_CASE_SOLUTION, [learnerId, lessonId, ref.caseId, this.clock.now()])
        })
        return { caseId, revealed: true }
    }

    /**
     * Stores one `case.result` a machine uploaded (already checked against the relay protocol's schema). A resend of the same client
     * event changes nothing. `case run X` runs X and every case before it, so every case the run's `upTo` names is recorded, in the
     * lab's order: each gets its run, and a green one is marked ever green when it is open at that point, so the green of one case
     * opens the next within the same upload. A run of a case that stays locked is kept but never opens the next one.
     */
    async recordCaseResult(learnerId: string, eventId: string, event: CaseResultEvent): Promise<CourseUploadReceipt> {
        const lab = await this.liveOf(event.lessonId)
        const order = caseOrderOf(lab.record)
        const ref = order.find((each) => each.caseId === event.caseId)
        if (ref === undefined || ref.kind !== event.kind)
            throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        const runs = caseRunsOfUpload(order, event)
        if (runs === null) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            await manager.query(LOCK_COURSE_LAB, [learnerId, event.lessonId])
            // The named case goes first under the upload's own event id: a resend stops here, before any other case is touched.
            const inserted: Array<{ event_id: string }> = await manager.query(
                INSERT_CASE_RUN,
                runParamsOf(
                    learnerId,
                    eventId,
                    event,
                    { caseId: event.caseId, kind: event.kind, status: event.status },
                    now,
                ),
            )
            if (inserted.length === 0) return { recorded: false }
            const marks = [...(await caseMarksOf(manager, learnerId, event.lessonId))]
            for (const run of runs) {
                if (run.caseId !== event.caseId)
                    await manager.query(
                        INSERT_CASE_RUN,
                        runParamsOf(learnerId, caseRunEventIdOf(eventId, run.caseId), event, run, now),
                    )
                if (run.status !== "green" || !unlockedIdsOf(order, marks).has(run.caseId)) continue
                await manager.query(MARK_CASE_GREEN, [learnerId, event.lessonId, run.caseId, now])
                marks.push({
                    caseId: run.caseId,
                    hintsOpened: 0,
                    everGreen: true,
                    solutionOpened: false,
                    predictedOption: null,
                    hintOpenedAt: null,
                    assisted: false,
                })
            }
            return { recorded: true }
        })
    }

    /** Records a `case.hint`: the level the learner opened through the MCP, in order, on an open case, never lowering what is open. */
    async recordHint(learnerId: string, event: CaseHintEvent): Promise<CourseUploadReceipt> {
        const lab = await this.liveOf(event.lessonId)
        const ref = refOf(caseOrderOf(lab.record), event.caseId)
        return this.entityManager.transaction(async (manager) => {
            await manager.query(LOCK_COURSE_LAB, [learnerId, event.lessonId])
            try {
                const opened = await this.openLevel(
                    manager,
                    learnerId,
                    event.lessonId,
                    lab,
                    ref,
                    event.level,
                    CourseErrorCode.PayloadInvalid,
                )
                return { recorded: opened }
            } catch (error: unknown) {
                // A level the learner has not earned by running again is not stored; the device's upload is answered, never retried for ever.
                if (error instanceof CourseError && error.code === CourseErrorCode.HintNeedsRun) return { recorded: false }
                throw error
            }
        })
    }

    /** Records a `case.reset`: the learner reset a case with a reference step (any unhappy one, or a happy one the starter breaks) to it and kept their work on `stashedBranch`. */
    async recordReset(learnerId: string, event: CaseResetEvent): Promise<CourseUploadReceipt> {
        const lab = await this.liveOf(event.lessonId)
        const ref = refOf(caseOrderOf(lab.record), event.caseId)
        if (!ref.hasReference) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        await this.entityManager.transaction(async (manager) => {
            await manager.query(LOCK_COURSE_LAB, [learnerId, event.lessonId])
            await manager.query(MARK_CASE_RESET, [
                learnerId,
                event.lessonId,
                event.caseId,
                event.stashedBranch,
                event.at,
                this.clock.now(),
            ])
        })
        return { recorded: true }
    }

    /**
     * Records a `case.trace`: the timeline of a run that was not green, kept as the case's one row for the learner. The case must be one
     * of the lab; a run older than the stored one changes nothing (a late or resent upload never covers a newer timeline).
     */
    async recordCaseTrace(learnerId: string, event: CaseTraceEvent): Promise<CourseUploadReceipt> {
        const lab = await this.liveOf(event.lessonId)
        refOf(caseOrderOf(lab.record), event.caseId)
        const rows: Array<{ case_id: string }> = await this.entityManager.query(UPSERT_CASE_TRACE, [
            learnerId,
            event.lessonId,
            event.caseId,
            event.ranAt,
            JSON.stringify(event.events),
            this.clock.now(),
        ])
        return { recorded: rows.length > 0 }
    }

    /** The live lab an upload names; an upload for a lesson without a lab is refused as not found. */
    private async liveOf(lessonId: string): Promise<CourseLabLive> {
        const lab = await this.labs.live(lessonId)
        if (lab === null) throw new CourseError({ code: CourseErrorCode.LessonNotFound })
        return lab
    }

    /**
     * Opens one hint level inside the lab lock and answers whether it was newly opened. A locked case refuses; a level the case lacks
     * refuses with `missing`; a level above the next one is out of order; an open level changes nothing.
     */
    private async openLevel(
        manager: EntityManager,
        learnerId: string,
        lessonId: string,
        lab: CourseLabLive,
        ref: CaseRef,
        level: number,
        missing: CourseErrorCode,
    ): Promise<boolean> {
        const marks = await caseMarksOf(manager, learnerId, lessonId)
        if (!unlockedIdsOf(caseOrderOf(lab.record), marks).has(ref.caseId))
            throw new CourseError({ code: CourseErrorCode.CaseLocked })
        const decision = hintDecisionOf(openedOf(marks, ref.caseId), level, ref.hints.length)
        if (decision === "missing") throw new CourseError({ code: missing })
        if (decision === "out-of-order") throw new CourseError({ code: CourseErrorCode.HintOutOfOrder })
        if (decision === "already-open") return false
        if (level > 1) {
            // Level N+1 opens only after a run stored since level N opened (owner 2026-11-28): a hint follows an attempt.
            const runs = await latestRunsOf(manager, learnerId, lessonId)
            const mark = marks.find((each) => each.caseId === ref.caseId)
            if (hintLockedOf(mark, runs.find((run) => run.caseId === ref.caseId), ref.hints.length))
                throw new CourseError({ code: CourseErrorCode.HintNeedsRun })
        }
        await manager.query(MARK_CASE_HINT, [learnerId, lessonId, ref.caseId, level, this.clock.now()])
        return true
    }
}
