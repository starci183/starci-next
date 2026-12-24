import { Injectable } from "@nestjs/common"
import { MoreThan, type EntityManager } from "typeorm"
import { LessonCatalogUpdatedEvent } from "@modules/events/learning"
import type { MessageBus } from "@modules/integrations/bus"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder, eachPage } from "@modules/platform/primitives"
import { lessonCatalogFactOf } from "./lesson-catalog-fact.policy"
import { InjectLessonBus } from "./lesson.decorators"
import { LessonLogEvent } from "./lesson.log-events"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"

/** How many live lessons one transaction announces: each row holds the whole content of a lesson. */
const LESSONS_PER_PAGE = 25

@Injectable()
/** Tells the other services again what every live lesson is, for the lessons imported before the catalogue fact carried its grading. */
export class LessonCatalogAnnouncementService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectLessonBus() private readonly bus: MessageBus,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /**
     * Announces every live lesson once. It may run again at any time: a consumer keeps one row per lesson, so a repeated fact
     * changes nothing. Answers, and logs, how many lessons it announced.
     */
    async announceAll(): Promise<number> {
        const lessons = await eachPage({
            first: "",
            size: LESSONS_PER_PAGE,
            read: (after) => this.announcePage(after),
            keyOf: (lesson) => lesson.lessonId,
        })
        this.logger.info(LessonLogEvent.CatalogAnnounced, { lessons })
        return lessons
    }

    /** Announces the live lessons after a lesson id, one bounded page in one transaction, and answers them. */
    private announcePage(after: string): Promise<ReadonlyArray<LessonVersionEntity>> {
        return this.entityManager.transaction(async (manager) => {
            const page = await manager.find(LessonVersionEntity, {
                where: { status: "published", lessonId: MoreThan(after) },
                order: { lessonId: "ASC" },
                take: LESSONS_PER_PAGE,
            })
            await eachInOrder(page, async (lesson) => {
                const dedupeKey = `lesson-catalog:${lesson.lessonId}:${lesson.version}:again`
                await this.bus.publish(
                    LessonCatalogUpdatedEvent.create(lessonCatalogFactOf(lesson), dedupeKey),
                    manager,
                    dedupeKey,
                )
            })
            return page
        })
    }
}
