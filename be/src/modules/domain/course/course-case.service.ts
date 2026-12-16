import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { advisoryXactLock, InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { eachInOrder, isRecord } from "@modules/platform/primitives"
import type {
    CourseCaseHintInput,
    CourseCaseResetInput,
    CourseCaseResultInput,
    CourseCaseTraceInput,
} from "./course-case.contracts"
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
    type CaseRun,
    type UploadedCaseRun,
} from "./course-case.policy"
import { latestRunsByCase, toCaseMark } from "./course-case-state.policy"
import type {
    CourseCasesView,
    CourseCaseTraceEventView,
    CourseCaseTraceView,
    CourseHintOpened,
    CourseLocale,
    CoursePredicted,
    CoursePredictionsView,
    CourseSolutionOpened,
    CourseUploadReceipt,
} from "./course-lab.contracts"
import { CourseLabService, type CourseLabLive } from "./course-lab.service"
import { COURSE_MESSAGES } from "./messages/course.messages"
import { CourseCaseMarkEntity } from "./persistence/entities/course-case-mark.entity"
import { CourseCaseRunEntity } from "./persistence/entities/course-case-run.entity"
import { CourseCaseTraceEntity } from "./persistence/entities/course-case-trace.entity"

/** Optional case trace result. */
export type OptionalCourseCaseTraceView = CourseCaseTraceView | null

/** Optional predicted option id. */
export type CoursePredictOptionId = string | null

/** The case of a lab a request names, or CASE_NOT_FOUND. */
const refOf = (order: ReadonlyArray<CaseRef>, caseId: string): CaseRef => {
    const ref = order.find((each) => each.caseId === caseId)
    if (ref === undefined) throw new CourseError({ code: CourseErrorCode.CaseNotFound })
    return ref
}

const failedBeforeMessageOf = (target: string, caseId: string): string =>
    (COURSE_MESSAGES.vi["case.failedBeforeTarget"] ?? "")
        .replaceAll("{target}", target)
        .replaceAll("{caseId}", caseId)

const runEntityValuesOf = (
    learnerId: string,
    eventId: string,
    event: CourseCaseResultInput,
    run: UploadedCaseRun,
    now: Date,
): Omit<CourseCaseRunEntity, "id"> => {
    const { caseId, status } = run
    const named = caseId === event.caseId
    const failed = named
        ? event.failed
        : { invariant: null, message: failedBeforeMessageOf(event.caseId, caseId) }
    return {
        learnerId,
        lessonId: event.lessonId,
        caseId,
        kind: run.kind,
        status,
        ranAt: new Date(event.ranAt),
        durationMs: event.durationMs,
        learnerCommit: event.learnerCommit,
        chaos: named ? { ...event.chaos } : {},
        upTo: named ? [...event.upTo] : [],
        failed: status === "green" || failed === undefined ? null : { ...failed },
        eventId,
        createdAt: now,
    }
}

const traceEventViewOf = (raw: unknown): CourseCaseTraceEventView | null => {
    if (!isRecord(raw)) return null
    if (
        typeof raw.atMs !== "number" ||
        typeof raw.service !== "string" ||
        typeof raw.kind !== "string" ||
        typeof raw.text !== "string"
    )
        return null
    return {
        atMs: raw.atMs,
        service: raw.service,
        kind: raw.kind,
        text: raw.text,
        amount: typeof raw.amount === "number" ? raw.amount : null,
        status: typeof raw.status === "number" ? raw.status : null,
        failed: raw.failed === true,
    }
}

/** The hint levels the learner opened on one case. */
const openedOf = (marks: ReadonlyArray<CaseMark>, caseId: string): number =>
    marks.find((mark) => mark.caseId === caseId)?.hintsOpened ?? 0

const resolveLocale = (locale: string): CourseLocale => (locale === "en" ? "en" : "vi")

const defaultMarkValues = (
    learnerId: string,
    lessonId: string,
    caseId: string,
    now: Date,
): Omit<CourseCaseMarkEntity, "id"> => ({
    learnerId,
    lessonId,
    caseId,
    hintsOpened: 0,
    everGreen: false,
    solutionOpened: false,
    predictedOption: null,
    predictedAt: null,
    hintOpenedAt: null,
    assisted: false,
    lastResetAt: null,
    stashedBranch: null,
    updatedAt: now,
})

@Injectable()
/**
 * The learner's state in a lab: which cases are open, the hints they opened and the runs their machine uploaded. A write is stored
 * before anything is shown next and a resend changes nothing twice (conventions rule 5); every write of one learner's lab runs under
 * one lock, so two uploads never decide an unlock on the same marks.
 */
export class CourseCaseService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        private readonly labs: CourseLabService,
    ) {}

    /** Every case of the lab in order with its status, hints, diff and reset for the learner, and the case to work on now. */
    async cases(learnerId: string, lessonId: string): Promise<CourseCasesView> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const [marks, runs] = await Promise.all([
            this.marksOf(this.entityManager, learnerId, lessonId),
            this.runsOf(this.entityManager, learnerId, lessonId),
        ])
        return casesViewOf(caseOrderOf(lab.record), marks, runs)
    }

    /**
     * The timeline of the newest red run of one case, or null when the machine uploaded none. It is its own read (never part of the lesson
     * door), and it only answers for a case of the lab the learner may read; the page shows it only while its `ranAt` is the case's newest run.
     */
    async caseTrace(learnerId: string, lessonId: string, caseId: string): Promise<OptionalCourseCaseTraceView> {
        const lab = await this.labs.readable(learnerId, lessonId)
        refOf(caseOrderOf(lab.record), caseId)
        const row = await this.entityManager.findOne(CourseCaseTraceEntity, {
            where: { learnerId, lessonId, caseId },
        })
        if (row === null) return null
        return {
            caseId: row.caseId,
            ranAt: row.ranAt.toISOString(),
            events: row.events.flatMap((event) => {
                const mapped = traceEventViewOf(event)
                return mapped === null ? [] : [mapped]
            }),
        }
    }

    /** The prediction of every case that asks one: the question and options now, the real outcome once the case ran. */
    async predictions(learnerId: string, lessonId: string, locale: string): Promise<CoursePredictionsView> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const [marks, runs] = await Promise.all([
            this.marksOf(this.entityManager, learnerId, lessonId),
            this.runsOf(this.entityManager, learnerId, lessonId),
        ])
        return predictionsViewOf(caseOrderOf(lab.record), marks, runs, resolveLocale(locale))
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
        optionId: CoursePredictOptionId,
    ): Promise<CoursePredicted> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const order = caseOrderOf(lab.record)
        const ref = refOf(order, caseId)
        const { predict } = ref
        if (predict === undefined || (optionId !== null && !predict.options.some((each) => each.id === optionId)))
            throw new CourseError({ code: CourseErrorCode.PredictNotFound })
        return this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `course-lab:${learnerId}:${lessonId}`)
            const marks = await this.marksOf(manager, learnerId, lessonId)
            if (!unlockedIdsOf(order, marks).has(ref.caseId)) throw new CourseError({ code: CourseErrorCode.CaseLocked })
            const kept = marks.find((mark) => mark.caseId === ref.caseId)?.predictedOption ?? null
            if (kept !== null) return { caseId, chosen: kept === "" ? null : kept }
            const runs = await this.runsOf(manager, learnerId, lessonId)
            if (runs.some((run) => run.caseId === ref.caseId)) throw new CourseError({ code: CourseErrorCode.PredictClosed })
            const now = this.clock.now()
            await this.upsertMark(manager, learnerId, lessonId, ref.caseId, now, (base) => ({
                ...base,
                predictedOption: base.predictedOption ?? (optionId ?? ""),
                predictedAt: base.predictedAt ?? now,
            }))
            return { caseId, chosen: optionId }
        })
    }

    /** Opens hint `level` of a case: only on an open case, after the level below and after a run made since it; an open level answers again unchanged. */
    async openHint(
        learnerId: string,
        lessonId: string,
        caseId: string,
        level: number,
        locale: string,
    ): Promise<CourseHintOpened> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const ref = refOf(caseOrderOf(lab.record), caseId)
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `course-lab:${learnerId}:${lessonId}`)
            await this.openLevel(manager, learnerId, lessonId, lab, ref, level, CourseErrorCode.HintNotFound)
        })
        const hint = ref.hints[level - 1]
        if (hint === undefined) throw new CourseError({ code: CourseErrorCode.HintNotFound })
        return { caseId, level, text: hintTextOf(hint, resolveLocale(locale)) }
    }

    /**
     * Records that the learner pressed "Stuck? View solution" on an open case, so its before-and-after block is revealed (owner
     * 2026-11-28). A locked case refuses; a second press changes nothing (the mark never goes back to unopened).
     */
    async openSolution(learnerId: string, lessonId: string, caseId: string): Promise<CourseSolutionOpened> {
        const lab = await this.labs.readable(learnerId, lessonId)
        const order = caseOrderOf(lab.record)
        const ref = refOf(order, caseId)
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `course-lab:${learnerId}:${lessonId}`)
            const marks = await this.marksOf(manager, learnerId, lessonId)
            if (!unlockedIdsOf(order, marks).has(ref.caseId)) throw new CourseError({ code: CourseErrorCode.CaseLocked })
            if (marks.some((mark) => mark.caseId === ref.caseId && mark.solutionOpened)) return
            const now = this.clock.now()
            await this.upsertMark(manager, learnerId, lessonId, ref.caseId, now, (base) => ({
                ...base,
                solutionOpened: true,
            }))
        })
        return { caseId, revealed: true }
    }

    /**
     * Stores one `case.result` a machine uploaded (already checked against the relay protocol's schema). A resend of the same client
     * event changes nothing. `case run X` runs X and every case before it, so every case the run's `upTo` names is recorded, in the
     * lab's order: each gets its run, and a green one is marked ever green when it is open at that point, so the green of one case
     * opens the next within the same upload. A run of a case that stays locked is kept but never opens the next one.
     */
    async recordCaseResult(
        learnerId: string,
        eventId: string,
        event: CourseCaseResultInput,
    ): Promise<CourseUploadReceipt> {
        const lab = await this.liveOf(event.lessonId)
        const order = caseOrderOf(lab.record)
        const ref = order.find((each) => each.caseId === event.caseId)
        if (ref?.kind !== event.kind) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        const runs = caseRunsOfUpload(order, event)
        if (runs === null) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `course-lab:${learnerId}:${event.lessonId}`)
            const inserted = await this.insertCaseRun(
                manager,
                runEntityValuesOf(
                    learnerId,
                    eventId,
                    event,
                    { caseId: event.caseId, kind: event.kind, status: event.status },
                    now,
                ),
            )
            if (!inserted) return { recorded: false }
            const marks = [...(await this.marksOf(manager, learnerId, event.lessonId))]
            await eachInOrder(runs, async (run) => {
                if (run.caseId !== event.caseId) {
                    await this.insertCaseRun(
                        manager,
                        runEntityValuesOf(learnerId, caseRunEventIdOf(eventId, run.caseId), event, run, now),
                    )
                }
                if (run.status !== "green" || !unlockedIdsOf(order, marks).has(run.caseId)) return
                await this.upsertMark(manager, learnerId, event.lessonId, run.caseId, now, (base) => ({
                    ...base,
                    everGreen: true,
                    assisted: base.assisted || (!base.everGreen && base.solutionOpened),
                }))
                marks.push({
                    caseId: run.caseId,
                    hintsOpened: 0,
                    everGreen: true,
                    solutionOpened: false,
                    predictedOption: null,
                    hintOpenedAt: null,
                    assisted: false,
                })
            })
            return { recorded: true }
        })
    }

    /** Records a `case.hint`: the level the learner opened through the MCP, in order, on an open case, never lowering what is open. */
    async recordHint(learnerId: string, event: CourseCaseHintInput): Promise<CourseUploadReceipt> {
        const lab = await this.liveOf(event.lessonId)
        const ref = refOf(caseOrderOf(lab.record), event.caseId)
        return this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `course-lab:${learnerId}:${event.lessonId}`)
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
                if (error instanceof CourseError && error.code === CourseErrorCode.HintNeedsRun) return { recorded: false }
                throw error
            }
        })
    }

    /** Records a `case.reset`: the learner reset a case with a reference step (any unhappy one, or a happy one the starter breaks) to it and kept their work on `stashedBranch`. */
    async recordReset(learnerId: string, event: CourseCaseResetInput): Promise<CourseUploadReceipt> {
        const lab = await this.liveOf(event.lessonId)
        const ref = refOf(caseOrderOf(lab.record), event.caseId)
        if (!ref.hasReference) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `course-lab:${learnerId}:${event.lessonId}`)
            const now = this.clock.now()
            await this.upsertMark(manager, learnerId, event.lessonId, event.caseId, now, (base) => ({
                ...base,
                lastResetAt: new Date(event.at),
                stashedBranch: event.stashedBranch,
            }))
        })
        return { recorded: true }
    }

    /**
     * Records a `case.trace`: the timeline of a run that was not green, kept as the case's one row for the learner. The case must be one
     * of the lab; a run older than the stored one changes nothing (a late or resent upload never covers a newer timeline).
     */
    async recordCaseTrace(learnerId: string, event: CourseCaseTraceInput): Promise<CourseUploadReceipt> {
        const lab = await this.liveOf(event.lessonId)
        refOf(caseOrderOf(lab.record), event.caseId)
        const ranAt = new Date(event.ranAt)
        const existing = await this.entityManager.findOne(CourseCaseTraceEntity, {
            where: { learnerId, lessonId: event.lessonId, caseId: event.caseId },
        })
        if (existing !== null && existing.ranAt.getTime() > ranAt.getTime()) return { recorded: false }
        await this.entityManager.upsert(
            CourseCaseTraceEntity,
            {
                learnerId,
                lessonId: event.lessonId,
                caseId: event.caseId,
                ranAt,
                events: [...event.events],
                createdAt: this.clock.now(),
            },
            ["learnerId", "lessonId", "caseId"],
        )
        return { recorded: true }
    }

    /** The live lab an upload names; an upload for a lesson without a lab is refused as not found. */
    private async liveOf(lessonId: string): Promise<CourseLabLive> {
        const lab = await this.labs.live(lessonId)
        if (lab === null) throw new CourseError({ code: CourseErrorCode.LessonNotFound })
        return lab
    }

    private async marksOf(manager: EntityManager, learnerId: string, lessonId: string): Promise<Array<CaseMark>> {
        const rows = await manager.find(CourseCaseMarkEntity, {
            where: { learnerId, lessonId },
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => toCaseMark(row))
    }

    private async runsOf(manager: EntityManager, learnerId: string, lessonId: string): Promise<Array<CaseRun>> {
        const rows = await manager.find(CourseCaseRunEntity, {
            where: { learnerId, lessonId },
            order: { ranAt: "DESC", createdAt: "DESC" },
            take: LIST_ROWS_MAX,
        })
        return latestRunsByCase(rows)
    }

    private async insertCaseRun(
        manager: EntityManager,
        values: Omit<CourseCaseRunEntity, "id">,
    ): Promise<boolean> {
        const existing = await manager.findOne(CourseCaseRunEntity, {
            where: { eventId: values.eventId },
        })
        if (existing !== null) return false
        await manager.save(CourseCaseRunEntity, manager.create(CourseCaseRunEntity, values))
        return true
    }

    private async upsertMark(
        manager: EntityManager,
        learnerId: string,
        lessonId: string,
        caseId: string,
        now: Date,
        mutate: (base: Omit<CourseCaseMarkEntity, "id">) => Omit<CourseCaseMarkEntity, "id">,
    ): Promise<void> {
        const existing = await manager.findOne(CourseCaseMarkEntity, {
            where: { learnerId, lessonId, caseId },
        })
        const base: Omit<CourseCaseMarkEntity, "id"> =
            existing === null
                ? defaultMarkValues(learnerId, lessonId, caseId, now)
                : {
                      learnerId: existing.learnerId,
                      lessonId: existing.lessonId,
                      caseId: existing.caseId,
                      hintsOpened: existing.hintsOpened,
                      everGreen: existing.everGreen,
                      solutionOpened: existing.solutionOpened,
                      predictedOption: existing.predictedOption,
                      predictedAt: existing.predictedAt,
                      hintOpenedAt: existing.hintOpenedAt,
                      assisted: existing.assisted,
                      lastResetAt: existing.lastResetAt,
                      stashedBranch: existing.stashedBranch,
                      updatedAt: now,
                  }
        await manager.upsert(CourseCaseMarkEntity, mutate(base), ["learnerId", "lessonId", "caseId"])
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
        const marks = await this.marksOf(manager, learnerId, lessonId)
        if (!unlockedIdsOf(caseOrderOf(lab.record), marks).has(ref.caseId))
            throw new CourseError({ code: CourseErrorCode.CaseLocked })
        const decision = hintDecisionOf(openedOf(marks, ref.caseId), level, ref.hints.length)
        if (decision === "missing") throw new CourseError({ code: missing })
        if (decision === "out-of-order") throw new CourseError({ code: CourseErrorCode.HintOutOfOrder })
        if (decision === "already-open") return false
        if (level > 1) {
            const runs = await this.runsOf(manager, learnerId, lessonId)
            const mark = marks.find((each) => each.caseId === ref.caseId)
            if (hintLockedOf(mark, runs.find((run) => run.caseId === ref.caseId), ref.hints.length))
                throw new CourseError({ code: CourseErrorCode.HintNeedsRun })
        }
        const now = this.clock.now()
        await this.upsertMark(manager, learnerId, lessonId, ref.caseId, now, (base) => ({
            ...base,
            hintsOpened: Math.max(base.hintsOpened, level),
            hintOpenedAt: level > base.hintsOpened ? now : base.hintOpenedAt,
        }))
        return true
    }
}
