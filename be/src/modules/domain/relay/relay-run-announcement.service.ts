import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { HarnessResultRecordedEvent, LessonRunRecordedEvent } from "@modules/events/career"
import { BATCH_ROWS, InjectEntityManagerOf } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { HARNESS_RESULT_SLOTS, harnessWhyOf, isHarnessTask } from "./relay-harness.policy"
import { lessonIdOfTask } from "./relay-lesson-manifest.policy"
import { RelayLogEvent } from "./relay.log-events"

@Injectable()
/**
 * Tells learning what a paired device ran: a /harness result as `career.harness-result-recorded` and a lesson result as
 * `career.lesson-run-recorded`, in the transaction that stores or reads the relay event. Any other event (a log, an ack, a project
 * or lab run) is not learning's business and tells nothing. `announceStored` tells the results already stored and may run again:
 * learning keeps the newest result of each check.
 */
export class RelayRunAnnouncementService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectEventBus() private readonly bus: MessageBus,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /** Publishes the fact of one stored relay event in the transaction given; answers whether there was one. */
    async announce(manager: EntityManager, row: RelayEventEntity): Promise<boolean> {
        if (row.kind !== "check.result" || row.checkId === null) return false
        const lessonId = lessonIdOfTask(row.taskId)
        if (lessonId !== null) {
            const key = `relay-lesson-run:${row.deviceId}:${row.eventId}`
            const event = LessonRunRecordedEvent.create(
                {
                    learnerId: row.learnerId,
                    lessonId,
                    scenarioId: row.checkId,
                    slot: row.slot,
                    passed: row.passed === true,
                    at: row.createdAt.toISOString(),
                },
                key,
            )
            await this.bus.publish(event, manager, key)
            return true
        }
        if (!isHarnessTask(row.taskId) || row.slot === null || !HARNESS_RESULT_SLOTS.includes(row.slot)) return false
        const key = `relay-harness-result:${row.deviceId}:${row.eventId}`
        const event = HarnessResultRecordedEvent.create(
            {
                learnerId: row.learnerId,
                slot: row.slot,
                taskId: row.taskId,
                checkId: row.checkId,
                ref: row.ref,
                passed: row.passed === true,
                commit: row.commitSha,
                why: harnessWhyOf(row.detail),
                detail: row.detail,
                at: row.createdAt.toISOString(),
            },
            key,
        )
        await this.bus.publish(event, manager, key)
        return true
    }

    /** Tells every /harness and lesson result already stored, one transaction per page; answers, and logs, how many it told. */
    async announceStored(): Promise<number> {
        const told = await this.announceAfter(null)
        this.logger.info(RelayLogEvent.StoredRunsAnnounced, { told })
        return told
    }

    /** One page of results after the one given, then the pages that follow. */
    private async announceAfter(after: string | null): Promise<number> {
        const page = await this.resultsAfter(after)
        const last = page.at(-1)
        if (last === undefined) return 0
        const told = await this.announcePage(page)
        return page.length < BATCH_ROWS ? told : told + (await this.announceAfter(last.id))
    }

    private announcePage(page: ReadonlyArray<RelayEventEntity>): Promise<number> {
        return this.entityManager.transaction(async (manager) => {
            let told = 0
            await eachInOrder(page, async (row) => {
                if (await this.announce(manager, row)) told += 1
            })
            return told
        })
    }

    /** The next stored results in id order after the one given. */
    private resultsAfter(after: string | null): Promise<ReadonlyArray<RelayEventEntity>> {
        const query = this.entityManager
            .createQueryBuilder(RelayEventEntity, "e")
            .where("e.kind = :kind", { kind: "check.result" })
            .andWhere("e.checkId IS NOT NULL")
            .andWhere("(e.taskId LIKE 'lesson:%' OR e.taskId LIKE 'harness:%')")
            .orderBy("e.id", "ASC")
            .limit(BATCH_ROWS)
        if (after !== null) query.andWhere("e.id > :after", { after })
        return query.getMany()
    }
}
