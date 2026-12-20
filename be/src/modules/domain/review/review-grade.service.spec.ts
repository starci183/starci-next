import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { REVIEW_LEARNER, cardRowOf, stateRowOf } from "@tests/fixtures/builders/review.builder"
import { StreakService } from "@modules/domain/streak"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { ReviewErrorCode } from "./errors/review.error"
import { ReviewCardEntity } from "./persistence/entities/review-card.entity"
import { ReviewDeckEntity } from "./persistence/entities/review-deck.entity"
import { ReviewReviewEntity } from "./persistence/entities/review-review.entity"
import { ReviewSettingsEntity } from "./persistence/entities/review-settings.entity"
import { ReviewStateEntity } from "./persistence/entities/review-state.entity"
import type { CardRow, StateRow } from "./persistence/review.rows"
import { ReviewGradeService } from "./review-grade.service"
import { REVIEW_SCHEDULER } from "./review-scheduler.port"
import { ladderScheduler, type ReviewScheduler } from "./review-scheduler.policy"
import { ReviewLogEvent } from "./review.log-events"

const NOW = new Date("2026-11-08T03:00:00.000Z")
const CARD_ID = "card:0-fullstack-mastery/0-module-1/0"

const toStateEntity = (row: StateRow): ReviewStateEntity =>
    Object.assign(new ReviewStateEntity(), {
        learnerId: REVIEW_LEARNER,
        itemId: row.item_id,
        source: row.source,
        status: row.status,
        step: row.step,
        dueOn: row.due_on,
        deckId: row.deck_id,
        lessonId: row.lesson_id,
        activityId: row.activity_id,
        lessonVersion: row.lesson_version,
        lastRevision: row.last_revision,
        flippedRevision: row.flipped_revision,
    })

const toCardEntity = (row: CardRow): ReviewCardEntity =>
    Object.assign(new ReviewCardEntity(), {
        itemId: row.item_id,
        deckId: row.deck_id,
        version: "v1",
        level: row.level,
        langs: row.langs,
        front: row.front,
        back: row.back,
    })

interface Options {
    /** The state the learner holds; null for none. */
    readonly state?: StateRow | null
    /** The state the transaction locks; defaults to the state. */
    readonly locked?: StateRow | null
    readonly card?: CardRow | null
    readonly stored?: string | null
    readonly remaining?: number
    readonly goal?: number | null
    readonly done?: number
}

const build = async (options: Options = {}) => {
    const state = options.state === undefined ? stateRowOf({ flipped_revision: 1 }) : options.state
    const locked = options.locked === undefined ? state : options.locked
    const card = options.card === undefined ? cardRowOf() : options.card
    const streak = mock<StreakService>()
    streak.recordStreakAction.mockResolvedValue({ counted: true, day: "2026-11-08" })
    const logger = mock<Logger>()
    const scheduler = mock<ReviewScheduler>()
    scheduler.schedule.mockImplementation((from, grade) => ladderScheduler.schedule(from, grade))
    scheduler.scheduleRetrieval.mockImplementation((grade) => ladderScheduler.scheduleRetrieval(grade))
    const em = mockEntityManager({
        insert: [ReviewReviewEntity, { identifiers: [{ id: "review-1" }], generatedMaps: [], raw: [] }],
        update: [ReviewStateEntity, { affected: 1, generatedMaps: [], raw: [] }],
    })
    em.findOne.mockImplementation((entity, findOptions) => {
        if (entity === ReviewStateEntity) {
            const hasLock =
                typeof findOptions === "object" && findOptions !== null && "lock" in findOptions && findOptions.lock
            const chosen = hasLock ? locked : state
            return Promise.resolve(chosen === null ? null : toStateEntity(chosen))
        }
        if (entity === ReviewDeckEntity)
            return Promise.resolve(
                card === null
                    ? null
                    : Object.assign(new ReviewDeckEntity(), {
                          deckId: card.deck_id,
                          liveVersion: "v1",
                          titles: card.deck_titles,
                      }),
            )
        if (entity === ReviewCardEntity) return Promise.resolve(card === null ? null : toCardEntity(card))
        if (entity === ReviewReviewEntity)
            return Promise.resolve(
                options.stored === undefined || options.stored === null
                    ? null
                    : Object.assign(new ReviewReviewEntity(), { grade: options.stored }),
            )
        if (entity === ReviewSettingsEntity)
            return Promise.resolve(
                options.goal === null
                    ? null
                    : Object.assign(new ReviewSettingsEntity(), { dailyGoal: options.goal ?? 10 }),
            )
        return Promise.resolve(null)
    })
    em.count.mockResolvedValue(options.done ?? 3)
    queueQueryBuilders(em, [{ getCount: options.remaining ?? 2 }])
    const tx = fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ReviewGradeService,
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: REVIEW_SCHEDULER, useValue: scheduler },
            { provide: LOGGER, useValue: logger },
            { provide: StreakService, useValue: streak },
        ],
    }).compile()
    return { service: moduleRef.get(ReviewGradeService), em, tx, streak, logger }
}

const params = (overrides: Record<string, unknown> = {}) => ({
    learnerId: REVIEW_LEARNER,
    itemId: CARD_ID,
    revision: 1,
    grade: "good",
    clozeCorrect: true,
    ...overrides,
})

describe("ReviewGradeService grade", () => {
    it("stores the review and moves the card one step up the ladder in one transaction", async () => {
        const { service, em, tx, streak } = await build({
            state: stateRowOf({ step: 1, flipped_revision: 1, last_revision: 0 }),
        })

        const view = await service.grade(params())

        expect(em.insert).toHaveBeenCalledWith(ReviewReviewEntity, {
            learnerId: REVIEW_LEARNER,
            itemId: CARD_ID,
            revision: 1,
            grade: "good",
            clozeCorrect: true,
            answeredAt: NOW,
            answeredOn: "2026-11-08",
        })
        expect(em.update).toHaveBeenCalledWith(
            ReviewStateEntity,
            { learnerId: REVIEW_LEARNER, itemId: CARD_ID },
            { status: "review", step: 2, dueOn: "2026-11-15", lastRevision: 1, updatedAt: NOW },
        )
        expect(tx.commits).toBe(1)
        expect(view).toMatchObject({ itemId: CARD_ID, goal: { daily: 10, done: 3 }, remainingToday: 2 })
        expect(streak.recordStreakAction).not.toHaveBeenCalled()
    })

    it("returns a forgotten card at the end of the session of today", async () => {
        const { service, em } = await build({ state: stateRowOf({ step: 4, flipped_revision: 1 }) })

        await service.grade(params({ grade: "again", clozeCorrect: null }))

        expect(em.update).toHaveBeenCalledWith(
            ReviewStateEntity,
            { learnerId: REVIEW_LEARNER, itemId: CARD_ID },
            { status: "learning", step: 0, dueOn: "2026-11-08", lastRevision: 1, updatedAt: NOW },
        )
    })
})

describe("ReviewGradeService grade retrieval items", () => {
    it("closes a retrieval item graded easy and asks once more after three days when the grade was weak", async () => {
        const state = stateRowOf({
            item_id: "retrieval:demo-lesson/demo--review",
            source: "retrieval",
            status: "learning",
            step: 0,
            flipped_revision: 1,
            lesson_id: "demo-lesson",
            deck_id: null,
        })
        const closed = await build({ state })
        const retry = await build({ state })

        await closed.service.grade(params({ itemId: state.item_id, grade: "easy" }))
        await retry.service.grade(params({ itemId: state.item_id, grade: "hard" }))

        expect(closed.em.update).toHaveBeenCalledWith(
            ReviewStateEntity,
            { learnerId: REVIEW_LEARNER, itemId: state.item_id },
            { status: "done", step: 0, dueOn: "2026-11-08", lastRevision: 1, updatedAt: NOW },
        )
        expect(retry.em.update).toHaveBeenCalledWith(
            ReviewStateEntity,
            { learnerId: REVIEW_LEARNER, itemId: state.item_id },
            { status: "learning", step: 0, dueOn: "2026-11-11", lastRevision: 1, updatedAt: NOW },
        )
    })

    it("reports the day to the streak, under the day as its action id, when the last item due is graded", async () => {
        const { service, streak } = await build({ remaining: 0 })

        await service.grade(params())

        expect(streak.recordStreakAction).toHaveBeenCalledWith(REVIEW_LEARNER, "review", "review-due-done", {
            actionId: "review-due-done:2026-11-08",
            sourceRef: "review:2026-11-08",
        })
    })
})

describe("ReviewGradeService grade streak report", () => {
    it("still answers the grade when the streak report fails, and logs it", async () => {
        const { service, streak, logger } = await build({ remaining: 0 })
        streak.recordStreakAction.mockRejectedValue(new Error("down"))

        await expect(service.grade(params())).resolves.toMatchObject({ remainingToday: 0 })

        expect(logger.error).toHaveBeenCalledWith(ReviewLogEvent.StreakReportFailed, expect.any(Error), {
            day: "2026-11-08",
        })
    })

    it("stores nothing twice: the same grade under a stored revision answers the item as it stands", async () => {
        const { service, em } = await build({ stored: "good" })

        await service.grade(params())

        expect(em.insert).not.toHaveBeenCalled()
        expect(em.update).not.toHaveBeenCalled()
    })

    it("refuses another grade under a stored revision and a revision that is not the next one", async () => {
        const stored = await build({ stored: "good" })
        const skipped = await build({ state: stateRowOf({ last_revision: 3, flipped_revision: 4 }) })

        await expect(stored.service.grade(params({ grade: "easy" }))).rejects.toMatchObject({
            code: ReviewErrorCode.RevisionConflict,
        })
        await expect(skipped.service.grade(params({ revision: 2 }))).rejects.toMatchObject({
            code: ReviewErrorCode.RevisionConflict,
        })
        expect(stored.tx.rollbacks).toBe(1)
    })
})

describe("ReviewGradeService grade refusals", () => {
    it("refuses a grade before the card was flipped, and stores nothing", async () => {
        const { service, em } = await build({ state: stateRowOf({ flipped_revision: 0 }) })

        await expect(service.grade(params())).rejects.toMatchObject({ code: ReviewErrorCode.NotFlipped })
        expect(em.insert).not.toHaveBeenCalled()
    })

    it("refuses a grade that is not one of the four", async () => {
        const { service } = await build()

        await expect(service.grade(params({ grade: "perfect" }))).rejects.toMatchObject({
            code: ReviewErrorCode.GradeInvalid,
        })
    })

    it("refuses an item the learner does not hold, in the check or under the lock, and a card no longer published", async () => {
        const missing = await build({ state: null })
        const vanished = await build({ locked: null })
        const unpublished = await build({ state: stateRowOf(), card: null })

        await expect(missing.service.grade(params())).rejects.toMatchObject({ code: ReviewErrorCode.ItemNotFound })
        await expect(vanished.service.grade(params())).rejects.toMatchObject({ code: ReviewErrorCode.ItemNotFound })
        await expect(unpublished.service.grade(params())).rejects.toMatchObject({ code: ReviewErrorCode.ItemNotFound })
    })
})

describe("ReviewGradeService grade access", () => {
    it("lets any learner grade a card they hold, with no Premium check in the way", async () => {
        const { service } = await build()

        await expect(service.grade(params())).resolves.toMatchObject({ itemId: CARD_ID })
    })

    it("reads a day with no goal row and no review as the default goal and nothing done", async () => {
        const { service } = await build({ stored: "good", goal: null, done: 0, remaining: 0 })

        const view = await service.grade(params())

        expect(view).toMatchObject({ goal: { daily: 10, done: 0 }, remainingToday: 0 })
    })
})
