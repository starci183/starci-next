import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import type { RelayHarnessRunRow } from "./relay-harness.port"
import { HARNESS_BUILD_TASK, HARNESS_DOCTOR_TASK, HARNESS_TRIAL_TASK } from "./relay-harness.policy"

const whyOf = (detail: Record<string, unknown> | null): string | null => {
    const why = detail?.["why"]
    const reason = detail?.["reason"]
    if (typeof why === "string") return why
    return typeof reason === "string" ? reason : null
}

@Injectable()
/**
 * The relay side of /harness: the newest relayed result of every build stage e2e, doctor probe and trial trap the learner's devices
 * uploaded. All of it is practice; the proof of a build stage is an attested CI run recorded by the harness capability.
 */
export class RelayHarnessService {
    constructor(@InjectEntityManagerOf("career") private readonly entityManager: EntityManager) {}

    /** The newest result of each e2e of every build the learner ran, for the hub and the builds. */
    buildResults(learnerId: string): Promise<ReadonlyArray<RelayHarnessRunRow>> {
        return this.results(learnerId, "harness-stage", HARNESS_BUILD_TASK)
    }

    /** The newest result of each doctor probe of both tools the learner's CLI uploaded. */
    doctorResults(learnerId: string): Promise<ReadonlyArray<RelayHarnessRunRow>> {
        return this.results(learnerId, "harness-doctor", HARNESS_DOCTOR_TASK)
    }

    /** The newest result of each trap and tool the learner ran. */
    trialResults(learnerId: string): Promise<ReadonlyArray<RelayHarnessRunRow>> {
        return this.results(learnerId, "harness-trial", HARNESS_TRIAL_TASK)
    }

    private async results(learnerId: string, slot: string, taskPrefix: string): Promise<ReadonlyArray<RelayHarnessRunRow>> {
        const rows = await this.entityManager
            .createQueryBuilder(RelayEventEntity, "e")
            .where("e.learnerId = :learnerId", { learnerId })
            .andWhere("e.kind = :kind", { kind: "check.result" })
            .andWhere("e.slot = :slot", { slot })
            .andWhere("e.checkId IS NOT NULL")
            .andWhere("e.taskId LIKE :prefix", { prefix: `${taskPrefix}%` })
            .orderBy("e.createdAt", "DESC")
            .addOrderBy("e.eventId", "DESC")
            .limit(LIST_ROWS_MAX)
            .getMany()
        const newest = new Map<string, RelayEventEntity>()
        for (const row of rows) {
            const key = `${row.taskId}\0${row.checkId ?? ""}\0${row.ref ?? ""}`
            if (!newest.has(key)) newest.set(key, row)
        }
        return [...newest.values()].map((row) => ({
            taskId: row.taskId,
            checkId: row.checkId ?? "",
            ref: row.ref,
            passed: row.passed === true,
            commit: row.commitSha,
            why: whyOf(row.detail),
            detail: row.detail,
            at: row.createdAt.toISOString(),
        }))
    }
}
