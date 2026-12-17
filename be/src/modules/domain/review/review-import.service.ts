import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { buildDeckDraft, deckHashOf } from "./deck-draft.policy"
import { ReviewError, ReviewErrorCode } from "./errors/review.error"
import { ReviewCardEntity } from "./persistence/entities/review-card.entity"
import { ReviewDeckVersionEntity } from "./persistence/entities/review-deck-version.entity"
import { ReviewDeckEntity } from "./persistence/entities/review-deck.entity"
import { InjectReviewSource, type ReviewSourceReader } from "./review-source.port"
import { ReviewLogEvent } from "./review.log-events"
import type { ImportReviewDecksParams, ReviewDeckDraft, ReviewImportReport, ReviewSourceDeck } from "./review.contracts"

@Injectable()
/**
 * Imports deck folders as immutable deck versions: the whole folder is read, parsed and validated before anything is written;
 * an identical version is left alone, other bytes under a stored version are refused, and a folder that fails never touches the
 * version that is live.
 */
export class ReviewImportService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectReviewSource() private readonly source: ReviewSourceReader,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /** Imports the decks of a checkout under one version label and logs one report line per deck. */
    async import(params: ImportReviewDecksParams): Promise<ReadonlyArray<ReviewImportReport>> {
        if (params.directory.trim() === "" || params.ref.trim() === "")
            throw new ReviewError({ code: ReviewErrorCode.ImportRejected })
        const present = await this.source.decks(params.directory)
        const wanted = params.only.split(",").filter((name) => name !== "")
        const missing = wanted.filter((name) => !present.some((deck) => deck.deckId === name))
        if (missing.length > 0)
            throw new ReviewError({ code: ReviewErrorCode.ImportRejected, params: { decks: missing.join(", ") } })
        const chosen = wanted.length === 0 ? present : present.filter((deck) => wanted.includes(deck.deckId))
        const reports: Array<ReviewImportReport> = []
        await eachInOrder(chosen, async (deck) => {
            const report = await this.importDeck(params, deck)
            this.logger.info(ReviewLogEvent.DeckImported, { ...report })
            reports.push(report)
        })
        const failed = reports.filter((report) => report.status === "refused" || report.status === "invalid")
        if (failed.length > 0) {
            const code = failed.some((report) => report.status === "refused")
                ? ReviewErrorCode.DeckImmutable
                : ReviewErrorCode.DeckInvalid
            throw new ReviewError({ code, params: { decks: failed.map((report) => report.deckId).join(", ") } })
        }
        return reports
    }

    private async importDeck(params: ImportReviewDecksParams, deck: ReviewSourceDeck): Promise<ReviewImportReport> {
        const files = await this.source.read(params.directory, deck)
        const { draft, issues } = buildDeckDraft(deck.course, deck.folder, files)
        const base = {
            deckId: deck.deckId,
            version: params.ref,
            contentHash: deckHashOf(files),
            files: files.length,
        }
        if (draft === null) return { ...base, status: "invalid", cards: 0, issues }
        const counts = { cards: draft.cards.length }
        const held = await this.entityManager.findOne(ReviewDeckVersionEntity, {
            where: { deckId: draft.deckId, version: params.ref },
        })
        if (held?.contentHash === draft.contentHash) return { ...base, ...counts, status: "unchanged", issues: [] }
        if (held !== null) {
            const message = `version ${params.ref} is stored with hash ${held.contentHash}, the source has ${draft.contentHash}`
            return { ...base, ...counts, status: "refused", issues: [{ path: deck.deckId, field: "", message }] }
        }
        await this.store(draft, params.ref)
        return { ...base, ...counts, status: "created", issues: [] }
    }

    private store(draft: ReviewDeckDraft, version: string): Promise<void> {
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const inserted = await manager
                .createQueryBuilder(ReviewDeckVersionEntity, "ver")
                .insert()
                .into(ReviewDeckVersionEntity)
                .values({
                    deckId: draft.deckId,
                    version,
                    contentHash: draft.contentHash,
                    sourceHashes: draft.sourceHashes,
                    importedAt: now,
                })
                .orIgnore()
                .returning("deck_id")
                .execute()
            if (!Array.isArray(inserted.raw) || inserted.raw.length === 0) {
                throw new ReviewError({ code: ReviewErrorCode.DeckImmutable })
            }
            if (draft.cards.length > 0) {
                await manager.insert(
                    ReviewCardEntity,
                    draft.cards.map((card) => ({
                        itemId: card.itemId,
                        version,
                        deckId: draft.deckId,
                        sortIndex: card.sortIndex,
                        level: card.level,
                        langs: card.langs,
                        front: card.front,
                        back: card.back,
                    })),
                )
            }
            await manager.upsert(
                ReviewDeckEntity,
                {
                    deckId: draft.deckId,
                    course: draft.course,
                    sortIndex: draft.sortIndex,
                    liveVersion: version,
                    difficulty: draft.difficulty,
                    titles: draft.titles,
                    descriptions: draft.descriptions,
                    moduleRefs: draft.moduleRefs,
                    tracks: draft.tracks,
                    cardCount: draft.cards.length,
                    updatedAt: now,
                },
                ["deckId"],
            )
        })
    }
}
