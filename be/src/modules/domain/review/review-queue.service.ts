import { Injectable } from "@nestjs/common"
import { In, type EntityManager } from "typeorm"
import { LessonContentService, LessonReadService } from "@modules/domain/lesson"
import { InjectNotificationProducer, type NotificationProducerPort } from "@modules/domain/notification"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { dayOf } from "@modules/domain/streak"
import { blankClozes } from "./cloze.policy"
import {
    REVIEW_GOAL_DEFAULT,
    type ReviewCardFront,
    type ReviewItemSummary,
    type ReviewLevel,
    type ReviewLocale,
    type ReviewSource,
    type ReviewStatus,
    type ReviewSummary,
    type ReviewTodayView,
} from "./review.contracts"
import { ReviewCardEntity } from "./persistence/entities/review-card.entity"
import { ReviewDeckEntity } from "./persistence/entities/review-deck.entity"
import { ReviewReviewEntity } from "./persistence/entities/review-review.entity"
import { ReviewSettingsEntity } from "./persistence/entities/review-settings.entity"
import { ReviewStateEntity } from "./persistence/entities/review-state.entity"

/** The most queue rows read for one learner. */
const QUEUE_ROWS_MAX = 2000

/** The most decks joined into one queue. */
const QUEUE_DECKS_MAX = 200

/** Statuses still eligible for the daily queue. */
const QUEUE_STATUSES: ReadonlyArray<ReviewStatus> = ["new", "learning", "review"]

/** A hydrated item in the daily queue. */
interface QueueItem {
    readonly itemId: string
    readonly source: ReviewSource
    readonly status: ReviewStatus
    readonly dueOn: string
    readonly updatedAt: Date
    readonly deckSortIndex: number
    readonly cardSortIndex: number
    readonly lessonId: string | null
    readonly activityId: string | null
    readonly lessonVersion: string | null
    readonly lastRevision: number
    readonly level: ReviewLevel | null
    readonly deckTitles: Readonly<Record<ReviewLocale, string>> | null
    readonly front: Readonly<Record<ReviewLocale, ReviewCardFront>> | null
    readonly clozeCounts: Readonly<Record<ReviewLocale, number>> | null
}

/** The part of the queue a learner can review today. */
interface DayQueue {
    readonly date: string
    readonly goal: number
    readonly done: number
    readonly due: ReadonlyArray<QueueItem>
    readonly fresh: ReadonlyArray<QueueItem>
}

@Injectable()
/** Builds the daily queue of a learner: what is due and what is new up to the goal. */
export class ReviewQueueService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        private readonly lessons: LessonReadService,
        private readonly content: LessonContentService,
        @InjectNotificationProducer() private readonly notifications: NotificationProducerPort,
    ) {}

    /** The queue of the day: due items (overdue first, oldest first), new items up to the goal. */
    async today(learnerId: string, locale: ReviewLocale): Promise<ReviewTodayView> {
        const queue = await this.build(learnerId)
        const [titles, prompts] = await Promise.all([
            this.lessonTitles(locale),
            this.retrievalPrompts([...queue.due, ...queue.fresh], locale),
        ])
        const summarize = (row: QueueItem): ReviewItemSummary => ({
            itemId: row.itemId,
            source: row.source,
            status: row.status,
            deckTitle: row.deckTitles?.[locale] ?? null,
            lessonTitle: row.lessonId === null ? null : (titles.get(row.lessonId) ?? row.lessonId),
            level: row.level,
            dueOn: row.dueOn,
            question: this.questionOf(row, locale, prompts),
            kind: kindOf(row, locale),
            reviewCount: row.lastRevision,
        })
        return {
            date: queue.date,
            due: queue.due.length,
            overdue: queue.due.filter((row) => row.dueOn < queue.date).length,
            newAvailable: queue.fresh.length,
            goal: { daily: queue.goal, done: queue.done },
            items: [...queue.due.map((row) => summarize(row)), ...queue.fresh.map((row) => summarize(row))],
        }
    }

    /** The counts of the day, for the hub. */
    async summary(learnerId: string, _locale: ReviewLocale): Promise<ReviewSummary> {
        const queue = await this.build(learnerId)
        return {
            date: queue.date,
            due: queue.due.length,
            overdue: queue.due.filter((row) => row.dueOn < queue.date).length,
            newAvailable: queue.fresh.length,
            goalDaily: queue.goal,
            doneToday: queue.done,
        }
    }

    private async loadQueueItems(learnerId: string): Promise<Array<QueueItem>> {
        const states = await this.entityManager.find(ReviewStateEntity, {
            where: { learnerId, status: In([...QUEUE_STATUSES]) },
            order: { dueOn: "ASC", updatedAt: "ASC", itemId: "ASC" },
            take: QUEUE_ROWS_MAX,
        })
        if (states.length === 0) return []
        const deckIds = [...new Set(states.flatMap((state) => (state.deckId === null ? [] : [state.deckId])))]
        const flashcardIds = states.filter((state) => state.source === "flashcard").map((state) => state.itemId)
        const [decks, cards] = await Promise.all([
            deckIds.length === 0
                ? Promise.resolve([])
                : this.entityManager.find(ReviewDeckEntity, {
                      where: { deckId: In(deckIds) },
                      take: QUEUE_DECKS_MAX,
                  }),
            flashcardIds.length === 0
                ? Promise.resolve([])
                : this.entityManager.find(ReviewCardEntity, {
                      where: { itemId: In(flashcardIds) },
                      take: QUEUE_ROWS_MAX,
                  }),
        ])
        const decksById = new Map(decks.map((deck) => [deck.deckId, deck]))
        const liveCards = new Map<string, ReviewCardEntity>()
        for (const card of cards) {
            const deck = decksById.get(card.deckId)
            if (card.version === deck?.liveVersion) liveCards.set(card.itemId, card)
        }
        return states
            .flatMap((state): Array<QueueItem> => {
                const deck = state.deckId === null ? undefined : decksById.get(state.deckId)
                const card = liveCards.get(state.itemId)
                if (state.source !== "retrieval" && card === undefined) return []
                return [
                    {
                        itemId: state.itemId,
                        source: state.source,
                        status: state.status,
                        dueOn: state.dueOn,
                        updatedAt: state.updatedAt,
                        deckSortIndex: deck?.sortIndex ?? Number.MAX_SAFE_INTEGER,
                        cardSortIndex: card?.sortIndex ?? Number.MAX_SAFE_INTEGER,
                        lessonId: state.lessonId,
                        activityId: state.activityId,
                        lessonVersion: state.lessonVersion,
                        lastRevision: state.lastRevision,
                        level: card?.level ?? null,
                        deckTitles: deck?.titles ?? null,
                        front: card?.front ?? null,
                        clozeCounts:
                            card === undefined
                                ? null
                                : { vi: card.back.vi.clozes.length, en: card.back.en.clozes.length },
                    },
                ]
            })
            .sort(compareQueueItems)
    }

    private async build(learnerId: string): Promise<DayQueue> {
        const date = dayOf(this.clock.now())
        const [rows, settings, done] = await Promise.all([
            this.loadQueueItems(learnerId),
            this.entityManager.findOne(ReviewSettingsEntity, { where: { learnerId } }),
            this.entityManager.count(ReviewReviewEntity, { where: { learnerId, answeredOn: date } }),
        ])
        const goal = settings?.dailyGoal ?? REVIEW_GOAL_DEFAULT
        const due = rows.filter((row) => row.status !== "new" && row.dueOn <= date)
        const fresh = rows.filter((row) => row.status === "new")
        const room = Math.max(0, goal - done - due.length)
        await this.notifyDue(learnerId, date, due.length)
        return {
            date,
            goal,
            done,
            due,
            fresh: fresh.slice(0, room),
        }
    }

    /**
     * NOTIFICATION CALL SITE (review.due): tells the learner "N review cards due" once per day, the first time the day's queue
     * is built with something due. The once-a-day guard is the claim row, so a reread or a retry notifies nothing more.
     */
    private async notifyDue(learnerId: string, date: string, due: number): Promise<void> {
        if (due === 0) return
        const existing = await this.entityManager.findOne(ReviewSettingsEntity, { where: { learnerId } })
        if (existing === null) {
            const inserted = await this.entityManager
                .createQueryBuilder(ReviewSettingsEntity, "s")
                .insert()
                .values({
                    learnerId,
                    dailyGoal: REVIEW_GOAL_DEFAULT,
                    dueNotifiedOn: date,
                    updatedAt: this.clock.now(),
                })
                .orIgnore()
                .execute()
            if (inserted.identifiers.length === 0) return
        } else {
            if (existing.dueNotifiedOn === date) return
            const updated = await this.entityManager
                .createQueryBuilder(ReviewSettingsEntity, "s")
                .update(ReviewSettingsEntity)
                .set({ dueNotifiedOn: date })
                .where("learner_id = :learnerId AND (due_notified_on IS NULL OR due_notified_on <> :date)", {
                    learnerId,
                    date,
                })
                .execute()
            if ((updated.affected ?? 0) === 0) return
        }
        await this.notifications.notify(learnerId, "review.due", { count: due }, "/review")
    }

    /** The front of an item: the card question with its cloze blanks, or the prompt of the retrieval activity. */
    private questionOf(row: QueueItem, locale: ReviewLocale, prompts: ReadonlyMap<string, string>): string {
        if (row.source === "flashcard") return blankClozes(row.front?.[locale].question ?? "")
        return prompts.get(`${row.lessonId}:${row.lessonVersion}:${row.activityId}`) ?? ""
    }

    /** The prompts of the retrieval items of the queue, read in one batch. */
    private retrievalPrompts(
        rows: ReadonlyArray<QueueItem>,
        locale: ReviewLocale,
    ): Promise<ReadonlyMap<string, string>> {
        const refs = rows.flatMap((row) =>
            row.source === "retrieval" &&
            row.lessonId !== null &&
            row.lessonVersion !== null &&
            row.activityId !== null
                ? [{ lessonId: row.lessonId, version: row.lessonVersion, activityId: row.activityId }]
                : [],
        )
        return this.content.prompts(refs, locale)
    }

    private async lessonTitles(locale: ReviewLocale): Promise<ReadonlyMap<string, string>> {
        const catalog = await this.lessons.catalog({
            locale,
            group: null,
            topic: null,
            category: null,
            difficulty: null,
            language: null,
            provider: null,
            q: null,
        })
        return new Map(catalog.map((lesson) => [lesson.id, lesson.title]))
    }
}

const kindOf = (row: QueueItem, locale: ReviewLocale): ReviewItemSummary["kind"] => {
    if (row.source === "retrieval") return "retrieval"
    return (row.clozeCounts?.[locale] ?? 0) > 0 ? "cloze" : "direct"
}

const compareQueueItems = (left: QueueItem, right: QueueItem): number =>
    left.dueOn.localeCompare(right.dueOn) ||
    left.updatedAt.getTime() - right.updatedAt.getTime() ||
    left.deckSortIndex - right.deckSortIndex ||
    left.cardSortIndex - right.cardSortIndex ||
    left.itemId.localeCompare(right.itemId)
