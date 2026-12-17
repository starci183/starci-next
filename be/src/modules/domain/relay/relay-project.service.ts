import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { ProjectRelayPort, RelayCheckResult, RelayResultsRequest } from "@modules/domain/project"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"

const toRelaySlot = (slot: string | null): RelayCheckResult["slot"] => {
    if (slot === "test" || slot === "probe" || slot === "e2e" || slot === "code-read") return slot
    return "test"
}

@Injectable()
/**
 * The project shard's relay port (contract.relay.channel `check.result`): the check results the learner's devices uploaded
 * for a project, oldest first. Each carries its client event id, so a resent upload is one result; all are practice.
 */
export class RelayProjectService implements ProjectRelayPort {
    constructor(@InjectEntityManagerOf("career") private readonly entityManager: EntityManager) {}

    /** The check results of the project since `after`, oldest first. */
    async checkResults(request: RelayResultsRequest): Promise<ReadonlyArray<RelayCheckResult>> {
        const qb = this.entityManager
            .createQueryBuilder(RelayEventEntity, "e")
            .where("e.learnerId = :learnerId", { learnerId: request.learnerId })
            .andWhere("e.taskId = :taskId", { taskId: request.projectId })
            .andWhere("e.kind = :kind", { kind: "check.result" })
            .andWhere("e.conceptId IS NOT NULL")
            .andWhere("e.slot IS NOT NULL")
        if (request.after !== null) qb.andWhere("e.createdAt > :after", { after: request.after })
        const rows = await qb
            .orderBy("e.createdAt", "ASC")
            .addOrderBy("e.eventId", "ASC")
            .limit(LIST_ROWS_MAX)
            .getMany()
        return rows.map((row) => ({
            eventId: row.eventId,
            runId: row.runId,
            conceptId: row.conceptId ?? "",
            slot: toRelaySlot(row.slot),
            ref: row.ref ?? "",
            passed: row.passed === true,
            commit: row.commitSha,
            at: row.createdAt,
        }))
    }
}
