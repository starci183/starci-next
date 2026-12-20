import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { RELAY_LESSON_BUG_CHECK_PREFIX, relayLessonTaskId } from "./relay-lesson.port"

/** Where one scenario run stands: running (started, no result yet), passed or failed. */
export type LessonRunStatus = "running" | "passed" | "failed"

/** Minimal run reference inspected by `isBugRun`. */
export interface LessonScenarioRunRef {
    /** Scenario the run belongs to; `isBugRun` uses it to tell a bug-pack run from other scenarios. */
    readonly scenarioId: string
}

/** The newest run of one scenario of a lesson, as the learner's device relayed it; practice, never proof. */
export interface LessonScenarioRunView {
    /** The scenario id (the check id the CLI named). */
    readonly scenarioId: string
    /** Running, passed or failed. */
    readonly status: LessonRunStatus
    /** The run id. */
    readonly runId: string
    /** `scenario` for a scenario run, `challenge` for a hidden scenario of a challenge, or null. */
    readonly slot: string | null
    /** The challenge id of a challenge run, or null. */
    readonly ref: string | null
    /** The exit code, or null while running. */
    readonly exitCode: number | null
    /** How long it ran in milliseconds, or null while running. */
    readonly durationMs: number | null
    /** The commit it ran on, or null. */
    readonly commit: string | null
    /** The newest output line block of the run, or null. */
    readonly output: string | null
    /** The challenge tier of a challenge run, or null. */
    readonly challengeTier: string | null
    /** The guards turned off for the run (a red run then is practice evidence, not a failure). */
    readonly guardsOff: ReadonlyArray<string>
    /** The concepts that had a running test. */
    readonly concepts: ReadonlyArray<string>
    /** The first `[invariant:<id>] <hint>` failure message, or null. */
    readonly why: string | null
    /** The ledger lines of the run, or null. */
    readonly ledger: string | null
    /** What a bug-pack test measured (its received line), or null. */
    readonly received: string | null
    /** When the newest event was stored, ISO 8601. */
    readonly at: string
}

/** True for the run of a bug-pack test (check id `bug:<test id>`). */
export const isBugRun = (run: LessonScenarioRunRef): boolean =>
    run.scenarioId.startsWith(RELAY_LESSON_BUG_CHECK_PREFIX)

/** The status a check's newest event gives. */
const statusOf = (row: RelayEventEntity): LessonRunStatus => {
    if (row.kind === "check.started") return "running"
    return row.passed === true ? "passed" : "failed"
}

const stringOrNull = (value: unknown): string | null => (typeof value === "string" ? value : null)

const stringArrayOf = (value: unknown): ReadonlyArray<string> =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []

@Injectable()
/**
 * The relay side of a lesson's scenarios: the newest run of every scenario the learner's devices ran under the lesson's task
 * (`lesson:<lesson id>`, the check id is the scenario id). All of it is practice; proof stays with CI.
 */
export class RelayLessonService {
    constructor(@InjectEntityManagerOf("career") private readonly entityManager: EntityManager) {}

    /** True when the newest run of every one of the scenarios passed with no guard off (a tier below is then green). */
    async allGreen(learnerId: string, lessonId: string, scenarioIds: ReadonlyArray<string>): Promise<boolean> {
        const runs = await this.runs(learnerId, lessonId)
        return scenarioIds.every((id) =>
            runs.some((run) => run.scenarioId === id && run.status === "passed" && run.guardsOff.length === 0),
        )
    }

    /**
     * The newest run of each check of the lesson the learner ran, by check id: the scenarios, the hidden challenge scenarios and
     * the bug-pack tests (`bug:<test id>`, see `isBugRun`).
     */
    async runs(learnerId: string, lessonId: string): Promise<ReadonlyArray<LessonScenarioRunView>> {
        const taskId = relayLessonTaskId(lessonId)
        const events = await this.entityManager
            .createQueryBuilder(RelayEventEntity, "e")
            .where("e.learnerId = :learnerId", { learnerId })
            .andWhere("e.taskId = :taskId", { taskId })
            .andWhere("e.kind IN (:...kinds)", { kinds: ["check.started", "check.result", "log"] })
            .andWhere("e.checkId IS NOT NULL")
            .orderBy("e.createdAt", "DESC")
            .addOrderBy("e.eventId", "DESC")
            .limit(LIST_ROWS_MAX)
            .getMany()

        const newestCheck = new Map<string, RelayEventEntity>()
        const newestLog = new Map<string, string | null>()
        for (const event of events) {
            const checkId = event.checkId
            if (checkId === null) continue
            if (event.kind === "log") {
                const logKey = `${event.runId}\0${checkId}`
                if (!newestLog.has(logKey)) newestLog.set(logKey, event.body)
            } else if (!newestCheck.has(checkId)) {
                newestCheck.set(checkId, event)
            }
        }

        return [...newestCheck.values()].map((row) => {
            const checkId = row.checkId ?? ""
            const detail = row.detail
            return {
                scenarioId: checkId,
                status: statusOf(row),
                runId: row.runId,
                slot: row.slot,
                ref: row.ref,
                exitCode: row.exitCode,
                durationMs: row.durationMs,
                commit: row.commitSha,
                output: newestLog.get(`${row.runId}\0${checkId}`) ?? null,
                challengeTier: stringOrNull(detail?.["challengeTier"]),
                guardsOff: stringArrayOf(detail?.["guardsOff"]),
                concepts: stringArrayOf(detail?.["concepts"]),
                why: stringOrNull(detail?.["why"]),
                ledger: stringOrNull(detail?.["ledger"]),
                received: stringOrNull(detail?.["received"]),
                at: row.createdAt.toISOString(),
            }
        })
    }

    /** True once any event of the learner's devices exists under the lesson's task: the source was pulled or a check ran. */
    async hasEvents(learnerId: string, lessonId: string): Promise<boolean> {
        const count = await this.entityManager.count(RelayEventEntity, {
            where: { learnerId, taskId: relayLessonTaskId(lessonId) },
        })
        return count > 0
    }
}
