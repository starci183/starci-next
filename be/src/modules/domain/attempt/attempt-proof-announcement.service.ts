import { createHash } from "node:crypto"
import { Injectable } from "@nestjs/common"
import { MoreThan, type EntityManager } from "typeorm"
import { LessonProgressChangedEvent } from "@modules/events/learning"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder, eachPage } from "@modules/platform/primitives"
import { AttemptLogEvent } from "./attempt.log-events"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"

/** Sorts before every row id: where the first page of the announcement of all proofs starts. */
const BEFORE_FIRST_ROW = "00000000-0000-0000-0000-000000000000"

/** The learner and the lesson whose proofs are announced. */
export interface AnnounceProofParams {
    /** The learner. */
    readonly learnerId: string
    /** The lesson. */
    readonly lessonId: string
}

@Injectable()
/** Tells the other services which outcomes a learner proved (`learning.lesson-progress-changed`), in the transaction of the proof. */
export class AttemptProofAnnouncementService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectEventBus() private readonly bus: MessageBus,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /** Announces every proved outcome of the learner in the lesson; none proved announces nothing. */
    async announce(manager: EntityManager, params: AnnounceProofParams): Promise<void> {
        const rows = await manager.find(LessonOutcomeLevelEntity, {
            where: { learnerId: params.learnerId, lessonId: params.lessonId, proved: MoreThan(0) },
            take: LIST_ROWS_MAX,
        })
        await this.publish(manager, rows)
    }

    /**
     * Announces every proved outcome stored, for the proofs made before the event existed. It may run again at any time: a consumer
     * keeps the highest level, so a repeated fact changes nothing. Answers, and logs, how many proved outcomes it announced.
     */
    async announceAll(): Promise<number> {
        const outcomes = await eachPage({
            first: BEFORE_FIRST_ROW,
            size: LIST_ROWS_MAX,
            read: (after) => this.announcePage(after),
            keyOf: (row) => row.id,
        })
        this.logger.info(AttemptLogEvent.ProofsAnnounced, { outcomes })
        return outcomes
    }

    /** Announces the proved outcomes after a row id, one bounded page in one transaction, and answers them. */
    private announcePage(after: string): Promise<ReadonlyArray<LessonOutcomeLevelEntity>> {
        return this.entityManager.transaction(async (manager) => {
            const page = await manager.find(LessonOutcomeLevelEntity, {
                where: { proved: MoreThan(0), id: MoreThan(after) },
                order: { id: "ASC" },
                take: LIST_ROWS_MAX,
            })
            const byLesson = new Map<string, Array<LessonOutcomeLevelEntity>>()
            for (const row of page) {
                const key = `${row.learnerId}:${row.lessonId}`
                byLesson.set(key, [...(byLesson.get(key) ?? []), row])
            }
            await eachInOrder([...byLesson.values()], (rows) => this.publish(manager, rows))
            return page
        })
    }

    /** Publishes the proved outcomes of one learner in one lesson; the key names the levels, so another proof is another message. */
    private async publish(manager: EntityManager, rows: ReadonlyArray<LessonOutcomeLevelEntity>): Promise<void> {
        const first = rows[0]
        if (first === undefined) return
        const outcomes = rows
            .map((row) => ({ id: row.outcomeId, proved: row.proved }))
            .sort((a, b) => a.id.localeCompare(b.id))
        const levels = createHash("sha256").update(JSON.stringify(outcomes)).digest("hex").slice(0, 32)
        const dedupeKey = `learning.lesson-progress-changed:${first.learnerId}:${first.lessonId}:${levels}`
        const payload = { learnerId: first.learnerId, lessonId: first.lessonId, outcomes }
        await this.bus.publish(LessonProgressChangedEvent.create(payload, dedupeKey), manager, dedupeKey)
    }
}
