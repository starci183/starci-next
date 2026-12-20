import { FakeClock, fakeTransaction, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { REVIEW_LEARNER } from "@tests/fixtures/builders/review.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { ReviewErrorCode } from "./errors/review.error"
import { ReviewCardEntity } from "./persistence/entities/review-card.entity"
import { ReviewDeckEntity } from "./persistence/entities/review-deck.entity"
import { ReviewLearnerDeckEntity } from "./persistence/entities/review-learner-deck.entity"
import { ReviewReviewEntity } from "./persistence/entities/review-review.entity"
import { ReviewSettingsEntity } from "./persistence/entities/review-settings.entity"
import { ReviewStateEntity } from "./persistence/entities/review-state.entity"
import { ReviewDeckService } from "./review-deck.service"
import type { ReviewCloze } from "./review.contracts"

const NOW = new Date("2026-11-08T03:00:00.000Z")
const DECK = "0-fullstack-mastery/0-module-1"

const deckEntity = (): ReviewDeckEntity =>
    Object.assign(new ReviewDeckEntity(), {
        deckId: DECK,
        course: "0-fullstack-mastery",
        sortIndex: 0,
        liveVersion: "v1",
        titles: { vi: "vi Module 1", en: "en Module 1" },
        descriptions: { vi: "vi description", en: "en description" },
        difficulty: "hard",
        cardCount: 20,
        moduleRefs: [],
        tracks: ["backend-fullstack"],
        updatedAt: NOW,
    })

const learnerDeckEntity = (active = true): ReviewLearnerDeckEntity =>
    Object.assign(new ReviewLearnerDeckEntity(), {
        learnerId: REVIEW_LEARNER,
        deckId: DECK,
        active,
        addedAt: NOW,
    })

const front = (question: string) => ({
    vi: { question: `vi ${question}`, tags: [] },
    en: { question, tags: ["secret-tag"] },
})

const back = (clozes: ReadonlyArray<ReviewCloze>) => ({
    vi: { answer: "vi SECRET-ANSWER", clozes },
    en: { answer: "en SECRET-ANSWER", clozes },
})

const sampleCards = (): Array<ReviewCardEntity> => [
    Object.assign(new ReviewCardEntity(), {
        itemId: "card:d/0",
        deckId: DECK,
        version: "v1",
        sortIndex: 0,
        level: "junior",
        langs: null,
        front: front("What is DI?"),
        back: back([]),
    }),
    Object.assign(new ReviewCardEntity(), {
        itemId: "card:d/1",
        deckId: DECK,
        version: "v1",
        sortIndex: 1,
        level: "junior",
        langs: null,
        front: front("A {{c1::container}} builds the graph"),
        back: back([{ n: 1, term: "container", distractors: ["factory"] }]),
    }),
    Object.assign(new ReviewCardEntity(), {
        itemId: "card:d/2",
        deckId: DECK,
        version: "v1",
        sortIndex: 2,
        level: "junior",
        langs: null,
        front: front("Why?"),
        back: back([{ n: 1, term: "x", distractors: ["y"] }]),
    }),
]

/** What an upsert of one row answers. */
const upserted = (identifier: object) => ({ identifiers: [identifier], generatedMaps: [], raw: [] })

const build = async (exists = true) => {
    const em = mockEntityManager({
        upsert: [
            [ReviewLearnerDeckEntity, upserted({ learnerId: REVIEW_LEARNER, deckId: DECK })],
            [ReviewSettingsEntity, upserted({ learnerId: REVIEW_LEARNER })],
        ],
    })
    em.findOne.mockImplementation((entity) => {
        if (entity === ReviewDeckEntity) return Promise.resolve(exists ? deckEntity() : null)
        return Promise.resolve(null)
    })
    em.find.mockImplementation((entity) => {
        if (entity === ReviewDeckEntity) return Promise.resolve([deckEntity()])
        if (entity === ReviewLearnerDeckEntity) return Promise.resolve([learnerDeckEntity(true)])
        if (entity === ReviewCardEntity) return Promise.resolve(sampleCards().slice(0, 2))
        if (entity === ReviewStateEntity) return Promise.resolve([])
        if (entity === ReviewReviewEntity)
            return Promise.resolve([
                Object.assign(new ReviewReviewEntity(), {
                    learnerId: REVIEW_LEARNER,
                    itemId: "a",
                    revision: 1,
                    grade: "good",
                    answeredOn: "2026-11-01",
                }),
                Object.assign(new ReviewReviewEntity(), {
                    learnerId: REVIEW_LEARNER,
                    itemId: "b",
                    revision: 1,
                    grade: "good",
                    answeredOn: "2026-11-02",
                }),
                Object.assign(new ReviewReviewEntity(), {
                    learnerId: REVIEW_LEARNER,
                    itemId: "c",
                    revision: 1,
                    grade: "easy",
                    answeredOn: "2026-11-03",
                }),
                Object.assign(new ReviewReviewEntity(), {
                    learnerId: REVIEW_LEARNER,
                    itemId: "d",
                    revision: 1,
                    grade: "again",
                    answeredOn: "2026-11-04",
                }),
                Object.assign(new ReviewReviewEntity(), {
                    learnerId: REVIEW_LEARNER,
                    itemId: "d",
                    revision: 2,
                    grade: "hard",
                    answeredOn: "2026-11-05",
                }),
                Object.assign(new ReviewReviewEntity(), {
                    learnerId: REVIEW_LEARNER,
                    itemId: "d",
                    revision: 3,
                    grade: "good",
                    answeredOn: "2026-11-06",
                }),
            ])
        return Promise.resolve([])
    })
    const tx = fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ReviewDeckService,
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(ReviewDeckService), em, tx }
}

describe("ReviewDeckService decks", () => {
    it("lists the decks titled in the locale, with whether the learner added each", async () => {
        const { service } = await build()

        const decks = await service.decks(REVIEW_LEARNER, { locale: "en", track: "backend-fullstack" })

        expect(decks).toEqual([
            {
                deckId: DECK,
                course: "0-fullstack-mastery",
                title: "en Module 1",
                description: "en description",
                difficulty: "hard",
                cardCount: 20,
                added: true,
                track: ["backend-fullstack"],
            },
        ])
    })

    it("filters out decks that do not match the requested track", async () => {
        const { service } = await build()

        await expect(service.decks(REVIEW_LEARNER, { locale: "vi", track: "other" })).resolves.toEqual([])
    })
})

describe("ReviewDeckService add and remove", () => {
    it("gives the learner the cards of a deck due today, bringing back suspended ones first", async () => {
        const { service, em, tx } = await build()
        queueQueryBuilders(em, [{ execute: { affected: 0 } }, { execute: { affected: 2 } }])

        await expect(service.add(REVIEW_LEARNER, DECK)).resolves.toEqual({ deckId: DECK, added: true, newCards: 2 })

        expect(em.upsert).toHaveBeenCalledWith(
            ReviewLearnerDeckEntity,
            { learnerId: REVIEW_LEARNER, deckId: DECK, active: true, addedAt: NOW },
            ["learnerId", "deckId"],
        )
        expect(tx.commits).toBe(1)
    })

    it("suspends the items of a removed deck and counts them", async () => {
        const { service, em } = await build()
        queueQueryBuilders(em, [{ execute: { affected: 1 } }])

        await expect(service.remove(REVIEW_LEARNER, DECK)).resolves.toEqual({
            deckId: DECK,
            added: false,
            suspended: 1,
        })

        expect(em.upsert).toHaveBeenCalledWith(
            ReviewLearnerDeckEntity,
            { learnerId: REVIEW_LEARNER, deckId: DECK, active: false, addedAt: NOW },
            ["learnerId", "deckId"],
        )
    })

    it("refuses a deck that does not exist", async () => {
        const { service } = await build(false)

        await expect(service.add(REVIEW_LEARNER, "x/y")).rejects.toMatchObject({ code: ReviewErrorCode.DeckNotFound })
        await expect(service.remove(REVIEW_LEARNER, "x/y")).rejects.toMatchObject({
            code: ReviewErrorCode.DeckNotFound,
        })
    })
})

describe("ReviewDeckService setGoal", () => {
    it("stores a goal from 5 to 50", async () => {
        const { service, em } = await build()

        await expect(service.setGoal(REVIEW_LEARNER, 25)).resolves.toEqual({ daily: 25 })

        expect(em.upsert).toHaveBeenCalledWith(
            ReviewSettingsEntity,
            { learnerId: REVIEW_LEARNER, dailyGoal: 25, updatedAt: NOW },
            ["learnerId"],
        )
    })

    it.each([4, 51, 10.5, Number.NaN])("refuses the goal %s", async (daily) => {
        const { service, em } = await build()

        await expect(service.setGoal(REVIEW_LEARNER, daily)).rejects.toMatchObject({
            code: ReviewErrorCode.GoalInvalid,
        })
        expect(em.upsert).not.toHaveBeenCalled()
    })
})

describe("ReviewDeckService stats", () => {
    it("measures the active days a week over 28 days and the recall rate of the first reviews", async () => {
        const { service } = await build()

        await expect(service.stats(REVIEW_LEARNER, { days: null })).resolves.toEqual({
            activeDaysPerWeek: 1.5,
            recallRateByReview: [
                { n: 1, rate: 0.75 },
                { n: 2, rate: 0 },
                { n: 3, rate: 1 },
            ],
        })
    })

    it("reads an empty history as zero active days", async () => {
        const { service, em } = await build()
        em.find.mockResolvedValue([])

        await expect(service.stats(REVIEW_LEARNER, { days: 7 })).resolves.toEqual({
            activeDaysPerWeek: 0,
            recallRateByReview: [],
        })
    })
})

interface DetailOptions {
    readonly added?: boolean
    readonly goal?: number | null
    readonly deck?: boolean
}

const buildDetail = async (options: DetailOptions = {}) => {
    const added = options.added ?? true
    const em = mockEntityManager()
    em.findOne.mockImplementation((entity) => {
        if (entity === ReviewDeckEntity) return Promise.resolve(options.deck === false ? null : deckEntity())
        if (entity === ReviewLearnerDeckEntity) return Promise.resolve(added ? learnerDeckEntity(true) : null)
        if (entity === ReviewSettingsEntity)
            return Promise.resolve(
                options.goal === null
                    ? null
                    : Object.assign(new ReviewSettingsEntity(), {
                          learnerId: REVIEW_LEARNER,
                          dailyGoal: options.goal ?? 10,
                          updatedAt: NOW,
                      }),
            )
        return Promise.resolve(null)
    })
    const states = Array.from({ length: 20 }, (_, index) =>
        Object.assign(new ReviewStateEntity(), {
            learnerId: REVIEW_LEARNER,
            itemId: `card:d/${index}`,
            deckId: DECK,
            status: index < 5 ? "review" : "learning",
            dueOn: index < 5 ? "2026-11-12" : "2026-11-08",
        }),
    )
    const reviewed = Array.from({ length: 8 }, (_, index) =>
        Object.assign(new ReviewReviewEntity(), { learnerId: REVIEW_LEARNER, itemId: `card:d/${index}` }),
    )
    em.find.mockImplementation((entity) => {
        if (entity === ReviewCardEntity) return Promise.resolve(sampleCards())
        if (entity === ReviewStateEntity) return Promise.resolve(states)
        if (entity === ReviewReviewEntity) return Promise.resolve(reviewed)
        return Promise.resolve([])
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            ReviewDeckService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(ReviewDeckService), em }
}

describe("ReviewDeckService deck", () => {
    it("answers the deck, three sample questions with the kind of each and never an answer, and the progress of the viewer", async () => {
        const { service } = await buildDetail()

        const detail = await service.deck(REVIEW_LEARNER, { deckId: DECK, locale: "en" })

        expect(detail.deck).toMatchObject({ deckId: DECK, title: "en Module 1", cardCount: 20, added: true })
        expect(detail.sampleCards).toEqual([
            { cardId: "card:d/0", kind: "direct", question: "What is DI?" },
            { cardId: "card:d/1", kind: "cloze", question: "A ____ builds the graph" },
            { cardId: "card:d/2", kind: "cloze", question: "Why?" },
        ])
        expect(JSON.stringify(detail)).not.toContain("SECRET")
        expect(detail.progress).toEqual({ total: 20, learned: 8, remembering: 5, needsReview: 3 })
    })
})

describe("ReviewDeckService deck pace and refusals", () => {
    it("paces new cards by the smaller of the daily goal and the cards not yet learned", async () => {
        const wide = await buildDetail({ goal: 30 })
        const narrow = await buildDetail({ goal: 5 })
        const unset = await buildDetail({ goal: null })

        await expect(wide.service.deck(REVIEW_LEARNER, { deckId: DECK, locale: "vi" })).resolves.toMatchObject({
            estimatedNewPerDay: 12,
        })
        await expect(narrow.service.deck(REVIEW_LEARNER, { deckId: DECK, locale: "vi" })).resolves.toMatchObject({
            estimatedNewPerDay: 5,
        })
        await expect(unset.service.deck(REVIEW_LEARNER, { deckId: DECK, locale: "vi" })).resolves.toMatchObject({
            estimatedNewPerDay: 10,
        })
    })

    it("shows no progress for a deck that is not added and paces it over all its cards", async () => {
        const { service } = await buildDetail({ added: false })

        const detail = await service.deck(REVIEW_LEARNER, { deckId: DECK, locale: "vi" })

        expect(detail.progress).toEqual({ total: 0, learned: 0, remembering: 0, needsReview: 0 })
        expect(detail.estimatedNewPerDay).toBe(10)
        expect(detail.sampleCards[0]?.question).toBe("vi What is DI?")
    })

    it("refuses an unknown deck with the not found code of the module", async () => {
        const { service } = await buildDetail({ deck: false })

        await expect(service.deck(REVIEW_LEARNER, { deckId: DECK, locale: "en" })).rejects.toMatchObject({
            code: ReviewErrorCode.DeckNotFound,
        })
    })
})
