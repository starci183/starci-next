import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { deckFilesOf, sourceFileOf } from "@tests/fixtures/builders/review.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { deckHashOf } from "./deck-draft.policy"
import { ReviewErrorCode } from "./errors/review.error"
import { ReviewCardEntity } from "./persistence/entities/review-card.entity"
import { ReviewDeckEntity } from "./persistence/entities/review-deck.entity"
import { ReviewDeckVersionEntity } from "./persistence/entities/review-deck-version.entity"
import { ReviewImportService } from "./review-import.service"
import { REVIEW_SOURCE, type ReviewSourceReader } from "./review-source.port"
import { ReviewLogEvent } from "./review.log-events"
import type { ReviewSourceDeck, ReviewSourceFile } from "./review.contracts"

const NOW = new Date("2026-11-08T03:00:00.000Z")
const DECK: ReviewSourceDeck = {
    deckId: "0-fullstack-mastery/0-module-1",
    course: "0-fullstack-mastery",
    folder: "0-module-1",
}
const OTHER: ReviewSourceDeck = {
    deckId: "2-devops-mastery/0-module-1",
    course: "2-devops-mastery",
    folder: "0-module-1",
}

interface BuildOptions {
    readonly held?: string | null
    readonly files?: ReadonlyArray<ReviewSourceFile>
    readonly inserted?: boolean
}

const build = async (options: BuildOptions = {}) => {
    const source = mock<ReviewSourceReader>()
    source.decks.mockResolvedValue([DECK, OTHER])
    source.read.mockResolvedValue(options.files ?? deckFilesOf())
    const logger = mock<Logger>()
    const em = mockEntityManager({
        insert: [ReviewCardEntity, { identifiers: [], generatedMaps: [], raw: [] }],
        upsert: [ReviewDeckEntity, { identifiers: [{ deckId: DECK.deckId }], generatedMaps: [], raw: [] }],
    })
    em.findOne.mockImplementation((entity) => {
        if (entity === ReviewDeckVersionEntity)
            return Promise.resolve(
                options.held === undefined || options.held === null
                    ? null
                    : Object.assign(new ReviewDeckVersionEntity(), { contentHash: options.held }),
            )
        return Promise.resolve(null)
    })
    queueQueryBuilders(
        em,
        [DECK, OTHER].map((deck) => ({ execute: { raw: options.inserted === false ? [] : [{ deck_id: deck.deckId }] } })),
    )
    const tx = fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ReviewImportService,
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: REVIEW_SOURCE, useValue: source },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(ReviewImportService), em, tx, source, logger }
}

const params = (only = DECK.deckId) => ({ directory: "data", ref: "origin-main", only })

describe("ReviewImportService import", () => {
    it("stores a new deck version with its cards and makes it the live one, then reports counts and the hash", async () => {
        const { service, em, tx, logger } = await build()

        const reports = await service.import(params())

        expect(reports).toEqual([
            {
                deckId: DECK.deckId,
                version: "origin-main",
                status: "created",
                contentHash: deckHashOf(deckFilesOf()),
                files: 6,
                cards: 2,
                issues: [],
            },
        ])
        expect(tx.commits).toBe(1)
        expect(em.insert).toHaveBeenCalledWith(
            ReviewCardEntity,
            expect.arrayContaining([
                expect.objectContaining({ itemId: "card:0-fullstack-mastery/0-module-1/0" }),
                expect.objectContaining({ itemId: "card:0-fullstack-mastery/0-module-1/1" }),
            ]),
        )
        expect(em.upsert).toHaveBeenCalledWith(
            ReviewDeckEntity,
            expect.objectContaining({
                deckId: DECK.deckId,
                liveVersion: "origin-main",
                difficulty: "hard",
                cardCount: 2,
                updatedAt: NOW,
            }),
            ["deckId"],
        )
        expect(logger.info).toHaveBeenCalledWith(
            ReviewLogEvent.DeckImported,
            expect.objectContaining({ status: "created" }),
        )
    })

    it("imports every deck of the checkout when no list is given", async () => {
        const { service, source } = await build()

        const reports = await service.import(params(""))

        expect(reports).toHaveLength(2)
        expect(source.read).toHaveBeenCalledTimes(2)
    })

    it("leaves an identical version alone", async () => {
        const { service, tx } = await build({ held: deckHashOf(deckFilesOf()) })

        const reports = await service.import(params())

        expect(reports[0]?.status).toBe("unchanged")
        expect(tx.commits).toBe(0)
    })
})

describe("ReviewImportService import refusals", () => {
    it("refuses other bytes under a stored version with REVIEW_DECK_IMMUTABLE, and stores nothing", async () => {
        const { service, tx } = await build({ held: "0".repeat(64) })

        await expect(service.import(params())).rejects.toMatchObject({ code: ReviewErrorCode.DeckImmutable })
        expect(tx.commits).toBe(0)
    })

    it("refuses a deck that fails validation with REVIEW_DECK_INVALID and stores nothing", async () => {
        const { service, tx, logger } = await build({ files: [sourceFileOf("vi.md", "stray")] })

        await expect(service.import(params())).rejects.toMatchObject({ code: ReviewErrorCode.DeckInvalid })
        expect(tx.commits).toBe(0)
        expect(logger.info).toHaveBeenCalledWith(
            ReviewLogEvent.DeckImported,
            expect.objectContaining({ status: "invalid", cards: 0 }),
        )
    })

    it("refuses a version that appeared between the check and the insert", async () => {
        const { service } = await build({ inserted: false })

        await expect(service.import(params())).rejects.toMatchObject({ code: ReviewErrorCode.DeckImmutable })
    })

    it("rejects a missing directory or ref and a deck the checkout does not hold", async () => {
        const { service } = await build()

        await expect(service.import({ directory: " ", ref: "r", only: "" })).rejects.toMatchObject({
            code: ReviewErrorCode.ImportRejected,
        })
        await expect(service.import({ directory: "d", ref: "", only: "" })).rejects.toMatchObject({
            code: ReviewErrorCode.ImportRejected,
        })
        await expect(service.import(params("no/such"))).rejects.toMatchObject({ code: ReviewErrorCode.ImportRejected })
    })
})
