import { Injectable } from "@nestjs/common"
import { In, Not, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { ReviewError, ReviewErrorCode } from "./errors/review.error"
import { blankClozes } from "./cloze.policy"
import { ReviewCardEntity } from "./persistence/entities/review-card.entity"
import { ReviewDeckEntity } from "./persistence/entities/review-deck.entity"
import { ReviewLearnerDeckEntity } from "./persistence/entities/review-learner-deck.entity"
import { ReviewReviewEntity } from "./persistence/entities/review-review.entity"
import { ReviewSettingsEntity } from "./persistence/entities/review-settings.entity"
import { ReviewStateEntity } from "./persistence/entities/review-state.entity"
import { addDays, dayOf } from "@modules/domain/streak"
import {
    REVIEW_GOAL_DEFAULT,
    REVIEW_GOAL_MAX,
    REVIEW_GOAL_MIN,
    type ReviewDeckDetailView,
    type ReviewDeckQuery,
    type ReviewDecksQuery,
    type ReviewDeckAddedView,
    type ReviewDeckRemovedView,
    type ReviewDeckView,
    type ReviewGoalSetView,
    type ReviewLocale,
    type ReviewStatsQuery,
    type ReviewStatsView,
} from "./review.contracts"

/** The most decks listed. */
const DECKS_MAX = 200

/** The most cards read for one deck. */
const DECK_CARDS_MAX = 2000

/** The most reviews scanned for learner statistics. */
const REVIEW_SCAN_MAX = 20000

/** How many cards a deck shows as a sample. */
const SAMPLE_CARDS = 3

/** How many days the statistics look back unless the caller says. */
const STATS_DAYS_DEFAULT = 28

/** How many initial reviews per item are summarized in recall statistics. */
const RECALL_RANK_MAX = 3

/** Aggregated recall counts for one review rank. */
interface RecallBucket {
    total: number
    recalled: number
}

/** Progress counts for one deck. */
interface DeckProgressCounts {
    readonly total: number
    readonly learned: number
    readonly remembering: number
}

@Injectable()
/** The decks of the picker, adding and removing a deck, the daily goal and the statistics. */
export class ReviewDeckService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Lists the decks in course order with whether the learner added each, optionally for one outcome track. */
    async decks(learnerId: string, query: ReviewDecksQuery): Promise<ReadonlyArray<ReviewDeckView>> {
        const { locale, track } = query
        const [decks, learnerDecks] = await Promise.all([
            this.entityManager.find(ReviewDeckEntity, {
                order: { course: "ASC", sortIndex: "ASC" },
                take: DECKS_MAX,
            }),
            this.entityManager.find(ReviewLearnerDeckEntity, {
                where: { learnerId, active: true },
                take: DECKS_MAX,
            }),
        ])
        const addedIds = new Set(learnerDecks.map((row) => row.deckId))
        return decks
            .filter((deck) => track === undefined || track === null || deck.tracks.includes(track))
            .map((deck) => toDeckView(deck, addedIds.has(deck.deckId), locale))
    }

    /**
     * One deck with its first cards as questions (never an answer), what the viewer has done with it and how many new cards a day
     * the goal brings. A deck that is not added has no progress.
     */
    async deck(learnerId: string, query: ReviewDeckQuery): Promise<ReviewDeckDetailView> {
        const { locale, deckId } = query
        const [deck, learnerDeck] = await Promise.all([
            this.entityManager.findOne(ReviewDeckEntity, { where: { deckId } }),
            this.entityManager.findOne(ReviewLearnerDeckEntity, { where: { learnerId, deckId } }),
        ])
        if (deck === null) throw new ReviewError({ code: ReviewErrorCode.DeckNotFound })
        const added = learnerDeck?.active ?? false
        const today = dayOf(this.clock.now())
        const [cards, progress, settings] = await Promise.all([
            this.entityManager.find(ReviewCardEntity, {
                where: { deckId, version: deck.liveVersion },
                order: { sortIndex: "ASC" },
                take: SAMPLE_CARDS,
            }),
            added ? this.loadDeckProgress(learnerId, deckId, today) : Promise.resolve({ total: 0, learned: 0, remembering: 0 }),
            this.entityManager.findOne(ReviewSettingsEntity, { where: { learnerId } }),
        ])
        const { total, learned, remembering } = progress
        const goal = settings?.dailyGoal ?? REVIEW_GOAL_DEFAULT
        return {
            deck: toDeckView(deck, added, locale),
            sampleCards: cards.map((card) => ({
                cardId: card.itemId,
                kind: card.back[locale].clozes.length > 0 ? "cloze" : "direct",
                question: blankClozes(card.front[locale].question),
            })),
            progress: { total, learned, remembering, needsReview: learned - remembering },
            estimatedNewPerDay: Math.max(0, Math.min(goal, (added ? total : deck.cardCount) - learned)),
        }
    }

    /** Gives the learner the cards of a deck, due today; a deck removed earlier comes back with its history. */
    async add(learnerId: string, deckId: string): Promise<ReviewDeckAddedView> {
        const deck = await this.requireDeck(deckId)
        const now = this.clock.now()
        const today = dayOf(now)
        const created = await this.entityManager.transaction(async (manager) => {
            await manager.upsert(ReviewLearnerDeckEntity, { learnerId, deckId, active: true, addedAt: now }, [
                "learnerId",
                "deckId",
            ])
            await manager
                .createQueryBuilder(ReviewStateEntity, "s")
                .update(ReviewStateEntity)
                .set({
                    status: () => "COALESCE(suspended_from, 'new')",
                    suspendedFrom: null,
                    updatedAt: now,
                })
                .where("learner_id = :learnerId AND deck_id = :deckId AND status = :suspended", {
                    learnerId,
                    deckId,
                    suspended: "suspended",
                })
                .execute()
            const cards = await manager.find(ReviewCardEntity, {
                where: { deckId, version: deck.liveVersion },
                order: { sortIndex: "ASC" },
                take: DECK_CARDS_MAX,
            })
            if (cards.length === 0) return 0
            const existing = await manager.find(ReviewStateEntity, {
                where: { learnerId, itemId: In(cards.map((card) => card.itemId)) },
                select: { itemId: true },
                take: DECK_CARDS_MAX,
            })
            const heldIds = new Set(existing.map((row) => row.itemId))
            const toInsert = cards
                .filter((card) => !heldIds.has(card.itemId))
                .map((card) => ({
                    learnerId,
                    itemId: card.itemId,
                    source: "flashcard" as const,
                    status: "new" as const,
                    step: -1,
                    dueOn: today,
                    addedBy: "deck",
                    deckId: card.deckId,
                    lastRevision: 0,
                    flippedRevision: 0,
                    createdAt: now,
                    updatedAt: now,
                }))
            if (toInsert.length === 0) return 0
            await manager
                .createQueryBuilder(ReviewStateEntity, "s")
                .insert()
                .values(toInsert)
                .orIgnore()
                .execute()
            return toInsert.length
        })
        return { deckId, added: true, newCards: created }
    }

    /** Suspends the items of a deck and keeps their history; adding the deck again brings them back. */
    async remove(learnerId: string, deckId: string): Promise<ReviewDeckRemovedView> {
        await this.requireDeck(deckId)
        const now = this.clock.now()
        const suspended = await this.entityManager.transaction(async (manager) => {
            await manager.upsert(ReviewLearnerDeckEntity, { learnerId, deckId, active: false, addedAt: now }, [
                "learnerId",
                "deckId",
            ])
            const result = await manager
                .createQueryBuilder(ReviewStateEntity, "s")
                .update(ReviewStateEntity)
                .set({
                    suspendedFrom: () => "status",
                    status: "suspended",
                    updatedAt: now,
                })
                .where("learner_id = :learnerId AND deck_id = :deckId AND status <> :suspended", {
                    learnerId,
                    deckId,
                    suspended: "suspended",
                })
                .execute()
            return result.affected ?? 0
        })
        return { deckId, added: false, suspended }
    }

    /** Sets the daily item goal, 5 to 50. */
    async setGoal(learnerId: string, daily: number): Promise<ReviewGoalSetView> {
        if (!Number.isInteger(daily) || daily < REVIEW_GOAL_MIN || daily > REVIEW_GOAL_MAX)
            throw new ReviewError({ code: ReviewErrorCode.GoalInvalid })
        await this.entityManager.upsert(
            ReviewSettingsEntity,
            { learnerId, dailyGoal: daily, updatedAt: this.clock.now() },
            ["learnerId"],
        )
        return { daily }
    }

    /** The active days a week over the last days, and the recall rate of the first three reviews of items. */
    async stats(learnerId: string, query: ReviewStatsQuery): Promise<ReviewStatsView> {
        const span = query.days ?? STATS_DAYS_DEFAULT
        const since = addDays(dayOf(this.clock.now()), -(span - 1))
        const reviews = await this.entityManager.find(ReviewReviewEntity, {
            where: { learnerId },
            order: { itemId: "ASC", revision: "ASC" },
            take: REVIEW_SCAN_MAX,
        })
        const activeDays = new Set(reviews.filter((row) => row.answeredOn >= since).map((row) => row.answeredOn)).size
        const seenPerItem = new Map<string, number>()
        const buckets = new Map<number, RecallBucket>()
        for (const review of reviews) {
            const rank = (seenPerItem.get(review.itemId) ?? 0) + 1
            seenPerItem.set(review.itemId, rank)
            if (rank > RECALL_RANK_MAX) continue
            const bucket = buckets.get(rank) ?? { total: 0, recalled: 0 }
            bucket.total += 1
            if (review.grade === "good" || review.grade === "easy") bucket.recalled += 1
            buckets.set(rank, bucket)
        }
        const recallRateByReview = [...buckets.entries()]
            .sort((left, right) => left[0] - right[0])
            .map(([n, bucket]) => ({
                n,
                rate: bucket.total === 0 ? 0 : bucket.recalled / bucket.total,
            }))
        return {
            activeDaysPerWeek: Math.round(((activeDays * 7) / span) * 10) / 10,
            recallRateByReview,
        }
    }

    private async loadDeckProgress(
        learnerId: string,
        deckId: string,
        today: string,
    ): Promise<DeckProgressCounts> {
        const states = await this.entityManager.find(ReviewStateEntity, {
            where: { learnerId, deckId, status: Not("suspended") },
            take: DECK_CARDS_MAX,
        })
        if (states.length === 0) return { total: 0, learned: 0, remembering: 0 }
        const reviews = await this.entityManager.find(ReviewReviewEntity, {
            where: { learnerId, itemId: In(states.map((state) => state.itemId)) },
            select: { itemId: true },
            take: REVIEW_SCAN_MAX,
        })
        const reviewedIds = new Set(reviews.map((row) => row.itemId))
        let learned = 0
        let remembering = 0
        for (const state of states) {
            if (!reviewedIds.has(state.itemId)) continue
            learned += 1
            if (state.status === "review" && state.dueOn > today) remembering += 1
        }
        return { total: states.length, learned, remembering }
    }

    private async requireDeck(deckId: string): Promise<ReviewDeckEntity> {
        const deck = await this.entityManager.findOne(ReviewDeckEntity, { where: { deckId } })
        if (deck === null) throw new ReviewError({ code: ReviewErrorCode.DeckNotFound })
        return deck
    }
}

/** One deck row as the picker lists it, titled in a locale. */
const toDeckView = (row: ReviewDeckEntity, added: boolean, locale: ReviewLocale): ReviewDeckView => ({
    deckId: row.deckId,
    course: row.course,
    title: row.titles[locale],
    description: row.descriptions[locale],
    difficulty: row.difficulty,
    cardCount: row.cardCount,
    added,
    track: row.tracks,
})
