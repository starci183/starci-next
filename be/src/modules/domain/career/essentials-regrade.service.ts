import { isDeepStrictEqual } from "node:util"
import { Injectable } from "@nestjs/common"
import { MoreThan, type EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder, eachPage } from "@modules/platform/primitives"
import { CareerLogEvent } from "./career.log-events"
import { InjectCareerPremium, type CareerPremiumSource } from "./career-premium.port"
import { ESSENTIALS_ITEM_TYPE } from "./essentials-evidence.policy"
import { EssentialsExperienceService } from "./essentials-experience.service"
import {
    InjectEssentialsAttempts,
    type EssentialsAttemptSource,
    type EssentialsProofFact,
} from "./essentials-sources.port"
import { InjectExperienceProducer, type ExperienceProducer } from "./experience-producer.port"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"

/** Sorts before every item id: where the first page of all items starts. */
const BEFORE_FIRST_ITEM = "00000000-0000-0000-0000-000000000000"

/** Whose items are graded again, about which lesson. */
export interface RegradeLessonParams {
    /** The learner. */
    readonly learnerId: string
    /** The lesson whose proof changed. */
    readonly lessonId: string
}

@Injectable()
/**
 * Grades the practising Essentials items again when the learner's proof of a lesson arrives after the item was made: the proof
 * travels from the learning database by event, so an item may exist first. As in the project settle, a learner without Premium gains
 * no line. An item whose lesson cannot be read yet keeps its grade, and one whose grade would not change is not written.
 */
export class EssentialsRegradeService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectLogger() private readonly logger: Logger,
        @InjectCareerPremium() private readonly entitlement: CareerPremiumSource,
        @InjectExperienceProducer() private readonly producer: ExperienceProducer,
        @InjectEssentialsAttempts() private readonly proofs: EssentialsAttemptSource,
        private readonly essentials: EssentialsExperienceService,
    ) {}

    /** Stores what the learner proved in a lesson, then grades their practising items about it again. Answers how many changed. */
    async takeProof(fact: EssentialsProofFact): Promise<number> {
        await this.proofs.recomputeProgress(fact)
        return this.regradeLesson({ learnerId: fact.learnerId, lessonId: fact.lessonId })
    }

    /** Grades the learner's practising items about the lesson again. Answers how many changed. */
    async regradeLesson(params: RegradeLessonParams): Promise<number> {
        const items = await this.entityManager.find(CareerExperienceItemEntity, {
            where: { learnerId: params.learnerId, itemType: ESSENTIALS_ITEM_TYPE, state: "practising" },
            take: LIST_ROWS_MAX,
        })
        return this.regradeEach(items.filter((item) => lessonOf(item) === params.lessonId))
    }

    /** Grades every practising Essentials item again, for the items made while no lesson could be read. Answers, and logs, how many changed. */
    async regradeAll(): Promise<number> {
        let changed = 0
        await eachPage({
            first: BEFORE_FIRST_ITEM,
            size: LIST_ROWS_MAX,
            read: async (after) => {
                const page = await this.entityManager.find(CareerExperienceItemEntity, {
                    where: { itemType: ESSENTIALS_ITEM_TYPE, state: "practising", itemId: MoreThan(after) },
                    order: { itemId: "ASC" },
                    take: LIST_ROWS_MAX,
                })
                changed += await this.regradeEach(page)
                return page
            },
            keyOf: ({ itemId }) => itemId,
        })
        this.logger.info(CareerLogEvent.EssentialsRegraded, { changed })
        return changed
    }

    private async regradeEach(items: ReadonlyArray<CareerExperienceItemEntity>): Promise<number> {
        let changed = 0
        await eachInOrder(items, async (item) => {
            if (await this.regrade(item)) changed += 1
        })
        return changed
    }

    private async regrade(item: CareerExperienceItemEntity): Promise<boolean> {
        const lessonId = lessonOf(item)
        if (lessonId === null || item.projectId === null) return false
        const { learnerId, projectId } = item
        if (!(await this.entitlement.getHasActiveEntitlement(learnerId))) return false
        if (!(await this.essentials.isReady({ learnerId, lessonId }))) {
            this.logger.warn(CareerLogEvent.RegradeSkipped, { itemId: item.itemId, lessonId })
            return false
        }
        const slots = item.slotValues.vi
        const project = { projectId, title: slots["project"] ?? "", language: slots["language"] ?? "" }
        const params = await this.essentials.preview({ learnerId, lessonId, project })
        if (isDeepStrictEqual([params.grade, params.slotValues], [item.grade, item.slotValues])) return false
        await this.producer.produce(params)
        return true
    }
}

/** The lesson an Essentials item is about: its subject is `<lesson>@<project>`; null when it is not of that shape. */
const lessonOf = (item: CareerExperienceItemEntity): string | null => {
    const suffix = `@${item.projectId ?? ""}`
    return item.projectId !== null && item.subject.endsWith(suffix) ? item.subject.slice(0, -suffix.length) : null
}
