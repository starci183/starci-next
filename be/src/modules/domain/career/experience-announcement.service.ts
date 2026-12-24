import { Injectable } from "@nestjs/common"
import { In, MoreThan, type EntityManager } from "typeorm"
import { ExperienceChangedEvent } from "@modules/events/career"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder, eachPage } from "@modules/platform/primitives"
import { CareerLogEvent } from "./career.log-events"
import { experienceFactOf } from "./experience-fact.policy"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { itemRowOf, type ItemRow } from "./persistence/career.rows"

/** Sorts before every item id: where the first page of the announcement of all items starts. */
const BEFORE_FIRST_ITEM = "00000000-0000-0000-0000-000000000000"

@Injectable()
/**
 * Tells the other services what became of a signed item (`career.experience-changed`), in the transaction of the change, so the
 * public CV of identity-api follows every signature, every show or hide and every revocation.
 */
export class ExperienceAnnouncementService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectEventBus() private readonly bus: MessageBus,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /** Announces the item as it stands after a change; an item nobody has signed announces nothing. Answers whether it did. */
    async announce(manager: EntityManager, item: ItemRow): Promise<boolean> {
        const fact = experienceFactOf(item)
        if (fact === null) return false
        const dedupeKey = `career.experience-changed:${fact.itemId}:${fact.revision}`
        await this.bus.publish(ExperienceChangedEvent.create(fact, dedupeKey), manager, dedupeKey)
        return true
    }

    /**
     * Announces every signed item, for the items signed before the event existed. It may run again at any time: a consumer keeps the
     * highest revision, so a repeated fact changes nothing. Answers, and logs, how many items it announced.
     */
    async announceAll(): Promise<number> {
        const items = await eachPage({
            first: BEFORE_FIRST_ITEM,
            size: LIST_ROWS_MAX,
            read: (after) => this.announcePage(after),
            keyOf: (item) => item.itemId,
        })
        this.logger.info(CareerLogEvent.ExperienceAnnounced, { items })
        return items
    }

    /** Announces the signed items after an item id, one bounded page in one transaction, and answers them. */
    private announcePage(after: string): Promise<ReadonlyArray<CareerExperienceItemEntity>> {
        return this.entityManager.transaction(async (manager) => {
            const page = await manager.find(CareerExperienceItemEntity, {
                where: { state: In(["verified", "revoked"]), itemId: MoreThan(after) },
                order: { itemId: "ASC" },
                take: LIST_ROWS_MAX,
            })
            await eachInOrder(page, async (item) => {
                await this.announce(manager, itemRowOf(item))
            })
            return page
        })
    }
}
