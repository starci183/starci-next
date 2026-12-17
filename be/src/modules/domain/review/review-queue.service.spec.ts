import { FakeClock, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { catalogItemOf } from "@tests/fixtures/builders/lesson-read.builder"
import { REVIEW_LEARNER } from "@tests/fixtures/builders/review.builder"
import { LessonContentService, LessonReadService } from "@modules/domain/lesson"
import { NOTIFICATION_PRODUCER, type NotificationProducerPort } from "@modules/domain/notification"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { ReviewCardEntity } from "./persistence/entities/review-card.entity"
import { ReviewDeckEntity } from "./persistence/entities/review-deck.entity"
import { ReviewSettingsEntity } from "./persistence/entities/review-settings.entity"
import { ReviewStateEntity } from "./persistence/entities/review-state.entity"
import { ReviewQueueService } from "./review-queue.service"
import type { ReviewCardFront, ReviewLevel, ReviewLocale, ReviewSource, ReviewStatus } from "./review.contracts"

const NOW = new Date("2026-11-08T03:00:00.000Z")
const DECK_ID = "0-fullstack-mastery/0-module-1"

interface QueueFixtureRow {
    readonly itemId: string
    readonly source: ReviewSource
    readonly status: ReviewStatus
    readonly step: number
    readonly dueOn: string
    readonly deckId: string | null
    readonly lessonId: string | null
    readonly activityId: string | null
    readonly lessonVersion: string | null
    readonly lastRevision: number
    readonly level: ReviewLevel | null
    readonly deckTitles: Readonly<Record<ReviewLocale, string>> | null
    readonly front: Readonly<Record<ReviewLocale, ReviewCardFront>> | null
    readonly clozeCounts: Readonly<Record<ReviewLocale, number>> | null
}

const defaultRow = (overrides: Partial<QueueFixtureRow> = {}): QueueFixtureRow => ({
    itemId: "card:d/0",
    source: "flashcard",
    status: "new",
    step: -1,
    dueOn: "2026-11-08",
    deckId: DECK_ID,
    lessonId: null,
    activityId: null,
    lessonVersion: null,
    lastRevision: 0,
    level: "junior",
    deckTitles: { vi: "vi Module 1", en: "en Module 1" },
    front: {
        vi: { question: "vi Why {{c1::container}}?", tags: [] },
        en: { question: "en Why {{c1::container}}?", tags: [] },
    },
    clozeCounts: { vi: 1, en: 1 },
    ...overrides,
})

const retrievalOf = (overrides: Partial<QueueFixtureRow> = {}): QueueFixtureRow =>
    defaultRow({
        itemId: "retrieval:demo-lesson/demo--review",
        source: "retrieval",
        status: "learning",
        deckId: null,
        lessonId: "demo-lesson",
        activityId: "demo--review",
        lessonVersion: "v1",
        level: null,
        deckTitles: null,
        front: null,
        clozeCounts: null,
        lastRevision: 2,
        ...overrides,
    })

interface BuildOptions {
    readonly goal?: number | null
    readonly done?: number
    readonly claimDue?: boolean
}

const fixtureEntitiesOf = (rows: ReadonlyArray<QueueFixtureRow>) => {
    const states = rows.map((row, index) =>
        Object.assign(new ReviewStateEntity(), {
            learnerId: REVIEW_LEARNER,
            itemId: row.itemId,
            source: row.source,
            status: row.status,
            step: row.step,
            dueOn: row.dueOn,
            updatedAt: new Date(NOW.getTime() + index * 1000),
            deckId: row.deckId,
            lessonId: row.lessonId,
            activityId: row.activityId,
            lessonVersion: row.lessonVersion,
            lastRevision: row.lastRevision,
            flippedRevision: 0,
        }),
    )
    const decks = rows
        .filter((row) => row.deckId !== null && row.deckTitles !== null)
        .map((row) =>
            Object.assign(new ReviewDeckEntity(), {
                deckId: row.deckId,
                liveVersion: "v1",
                sortIndex: 0,
                titles: row.deckTitles,
            }),
        )
    const cards = rows
        .filter((row) => row.source === "flashcard" && row.front !== null)
        .map((row, index) =>
            Object.assign(new ReviewCardEntity(), {
                itemId: row.itemId,
                deckId: row.deckId ?? DECK_ID,
                version: "v1",
                sortIndex: index,
                level: row.level ?? "junior",
                front: row.front,
                back: {
                    vi: {
                        answer: "",
                        clozes: Array.from({ length: row.clozeCounts?.vi ?? 0 }, (_, idx) => ({
                            n: idx + 1,
                            term: "t",
                            distractors: [],
                        })),
                    },
                    en: {
                        answer: "",
                        clozes: Array.from({ length: row.clozeCounts?.en ?? 0 }, (_, idx) => ({
                            n: idx + 1,
                            term: "t",
                            distractors: [],
                        })),
                    },
                },
            }),
        )
    return { states, decks, cards }
}

const build = async (rows: ReadonlyArray<QueueFixtureRow>, options: BuildOptions = {}) => {
    const lessons = mock<LessonReadService>()
    lessons.catalog.mockResolvedValue([catalogItemOf("demo-lesson", "Demo lesson")])
    const content = mock<LessonContentService>()
    content.prompts.mockResolvedValue(new Map([["demo-lesson:v1:demo--review", "Explain the review."]]))
    const { states, decks, cards } = fixtureEntitiesOf(rows)
    const em = mockEntityManager()
    em.find.mockImplementation((entity) => {
        if (entity === ReviewStateEntity) return Promise.resolve(states)
        if (entity === ReviewDeckEntity) return Promise.resolve(decks)
        if (entity === ReviewCardEntity) return Promise.resolve(cards)
        return Promise.resolve([])
    })
    em.findOne.mockImplementation((entity) => {
        if (entity === ReviewSettingsEntity)
            return Promise.resolve(
                options.goal === null
                    ? null
                    : Object.assign(new ReviewSettingsEntity(), {
                          learnerId: REVIEW_LEARNER,
                          dailyGoal: options.goal ?? 10,
                          dueNotifiedOn: options.claimDue === true ? null : "2026-11-08",
                      }),
            )
        return Promise.resolve(null)
    })
    em.count.mockResolvedValue(options.done ?? 0)
    queueQueryBuilders(em, [
        {
            execute: {
                affected: options.claimDue === true ? 1 : 0,
                identifiers: options.claimDue === true ? [{ id: "1" }] : [],
            },
        },
    ])
    const producer = mock<NotificationProducerPort>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            ReviewQueueService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LessonReadService, useValue: lessons },
            { provide: LessonContentService, useValue: content },
            { provide: NOTIFICATION_PRODUCER, useValue: producer },
        ],
    }).compile()
    return { service: moduleRef.get(ReviewQueueService), em, lessons, content, notify: producer.notify }
}

const dueRow = (n: number, due = "2026-11-08", overrides: Partial<QueueFixtureRow> = {}) =>
    defaultRow({ itemId: `card:d/${n}`, status: "learning", step: 1, dueOn: due, ...overrides })

const freshRow = (n: number, overrides: Partial<QueueFixtureRow> = {}) =>
    defaultRow({ itemId: `card:d/${n}`, ...overrides })

describe("ReviewQueueService today", () => {
    it("lists the due items oldest first, then new items up to the goal, and counts the overdue ones", async () => {
        const rows = [
            dueRow(1, "2026-11-06"),
            dueRow(2),
            dueRow(3, "2026-11-09"),
            freshRow(4),
            freshRow(5),
            freshRow(6),
        ]
        const { service } = await build(rows, { goal: 5, done: 1 })

        const today = await service.today(REVIEW_LEARNER, "vi")

        expect(today).toMatchObject({
            date: "2026-11-08",
            due: 2,
            overdue: 1,
            newAvailable: 2,
            goal: { daily: 5, done: 1 },
        })
        expect(today.items.map((item) => item.itemId)).toEqual(["card:d/1", "card:d/2", "card:d/4", "card:d/5"])
        expect(today.items[0]).toMatchObject({
            deckTitle: "vi Module 1",
            level: "junior",
            source: "flashcard",
        })
    })

    it("offers every due and new item, retrieval items included, to every learner and marks none locked", async () => {
        const rows = [dueRow(1), dueRow(2), retrievalOf({ dueOn: "2026-11-08" }), freshRow(3), freshRow(4)]
        const { service } = await build(rows)

        const today = await service.today(REVIEW_LEARNER, "en")

        expect(today).toMatchObject({ due: 3, newAvailable: 2 })
        expect(today.items.map((item) => item.itemId)).toEqual([
            "card:d/1",
            "card:d/2",
            "retrieval:demo-lesson/demo--review",
            "card:d/3",
            "card:d/4",
        ])
        expect(JSON.stringify(today)).not.toContain("locked")
    })

    it("serves the retrieval items with the lesson title, and falls back to the lesson id", async () => {
        const rows = [retrievalOf(), retrievalOf({ itemId: "retrieval:other/x", lessonId: "other" })]
        const { service } = await build(rows, { goal: null })

        const today = await service.today(REVIEW_LEARNER, "vi")

        expect(today.goal.daily).toBe(10)
        expect(today.items.map((item) => [item.lessonTitle, item.deckTitle, item.level])).toEqual([
            ["Demo lesson", null, null],
            ["other", null, null],
        ])
    })
})

describe("ReviewQueueService question of an item", () => {
    it("serves the card question with blanks, its kind and review count, and the retrieval prompt from one batched read", async () => {
        const rows = [
            dueRow(1),
            dueRow(2, "2026-11-08", {
                clozeCounts: { vi: 0, en: 0 },
                front: { vi: { question: "vi Q", tags: [] }, en: { question: "en Q", tags: [] } },
            }),
            retrievalOf({ dueOn: "2026-11-08" }),
        ]
        const { service, content } = await build(rows)

        const today = await service.today(REVIEW_LEARNER, "en")

        expect(today.items.map((item) => [item.question, item.kind, item.reviewCount])).toEqual([
            ["en Why ____?", "cloze", 0],
            ["en Q", "direct", 0],
            ["Explain the review.", "retrieval", 2],
        ])
        expect(JSON.stringify(today)).not.toContain("container")
        expect(content.prompts).toHaveBeenCalledTimes(1)
    })
})

describe("ReviewQueueService summary and notice", () => {
    it("reads a day with no review row as nothing done", async () => {
        const { service } = await build([dueRow(1)], { goal: null, done: 0 })

        await expect(service.summary(REVIEW_LEARNER, "vi")).resolves.toMatchObject({ doneToday: 0, goalDaily: 10 })
    })

    it("offers no new item once the goal is met", async () => {
        const { service } = await build([dueRow(1), freshRow(2)], { goal: 5, done: 5 })

        await expect(service.today(REVIEW_LEARNER, "vi")).resolves.toMatchObject({ due: 1, newAvailable: 0 })
    })
})

describe("ReviewQueueService summary", () => {
    it("counts the day for the hub without reading the lesson titles", async () => {
        const { service, lessons } = await build([dueRow(1, "2026-11-01"), freshRow(2)], { goal: 8, done: 3 })

        await expect(service.summary(REVIEW_LEARNER, "vi")).resolves.toEqual({
            date: "2026-11-08",
            due: 1,
            overdue: 1,
            newAvailable: 1,
            goalDaily: 8,
            doneToday: 3,
        })
        expect(lessons.catalog).not.toHaveBeenCalled()
    })
})

describe("ReviewQueueService due notice", () => {
    it("tells the learner once a day how many cards are due, with a link to /review", async () => {
        const { service, notify } = await build([dueRow(1), dueRow(2)], { claimDue: true })

        await service.summary(REVIEW_LEARNER, "vi")

        expect(notify).toHaveBeenCalledWith(REVIEW_LEARNER, "review.due", { count: 2 }, "/review")
    })

    it("says nothing a second time the same day, and nothing when no card is due", async () => {
        const { service, notify } = await build([dueRow(1)])
        await service.summary(REVIEW_LEARNER, "vi")
        const quiet = await build([freshRow(1)], { claimDue: true })
        await quiet.service.summary(REVIEW_LEARNER, "vi")

        expect(notify).not.toHaveBeenCalled()
        expect(quiet.notify).not.toHaveBeenCalled()
    })
})
