import { readFileSync } from "node:fs"
import { TestWorldError, TestWorldErrorCode } from "@starci/test-world"
import type { EntityManager } from "typeorm"
import { reviewEntities } from "@modules/domain/review"
import { entityOf } from "./lesson.builder"

const ReviewDeckVersionEntity = entityOf(reviewEntities, "ReviewDeckVersionEntity")
const ReviewCardEntity = entityOf(reviewEntities, "ReviewCardEntity")
const ReviewDeckEntity = entityOf(reviewEntities, "ReviewDeckEntity")

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value)

const recordsOf = (value: unknown): ReadonlyArray<Record<string, unknown>> =>
    Array.isArray(value) ? value.filter(isRecord) : []

const parseReviewSeed = (raw: string): Record<string, unknown> => {
    try {
        const parsed: unknown = JSON.parse(raw)
        if (!isRecord(parsed)) {
            throw new TestWorldError({
                code: TestWorldErrorCode.NotDeclared,
                params: { detail: "invalid review seed JSON" },
            })
        }
        return parsed
    } catch (cause) {
        if (cause instanceof TestWorldError) throw cause
        throw new TestWorldError({
            code: TestWorldErrorCode.NotDeclared,
            params: { detail: "invalid review seed JSON" },
            cause,
        })
    }
}

/** Loads the exact review data of the dev stack on the isolated test connection. */
export const persistReview = async (manager: EntityManager | undefined, path: string): Promise<void> => {
    if (manager === undefined) return
    const seed = parseReviewSeed(readFileSync(path, "utf8"))
    const now = new Date("2026-01-01T00:00:00.000Z")
    const versions = recordsOf(seed["review_deck_versions"])
    const cards = recordsOf(seed["review_cards"])
    const decks = recordsOf(seed["review_decks"])
    if (versions.length > 0) {
        await manager
            .createQueryBuilder(ReviewDeckVersionEntity, "review_deck_versions")
            .insert()
            .into(ReviewDeckVersionEntity)
            .values(
                versions.map((row) => ({
                    deckId: String(row["deck_id"]),
                    version: String(row["version"]),
                    contentHash: String(row["content_hash"]),
                    sourceHashes: row["source_hashes"],
                    importedAt: now,
                })),
            )
            .orIgnore()
            .execute()
    }
    if (cards.length > 0) {
        await manager
            .createQueryBuilder(ReviewCardEntity, "review_cards")
            .insert()
            .into(ReviewCardEntity)
            .values(
                cards.map((row) => ({
                    itemId: String(row["item_id"]),
                    version: String(row["version"]),
                    deckId: String(row["deck_id"]),
                    sortIndex: Number(row["sort_index"]),
                    level: String(row["level"]),
                    langs: typeof row["langs"] === "string" ? row["langs"] : null,
                    front: row["front"],
                    back: row["back"],
                })),
            )
            .orIgnore()
            .execute()
    }
    if (decks.length > 0) {
        await manager
            .createQueryBuilder(ReviewDeckEntity, "review_decks")
            .insert()
            .into(ReviewDeckEntity)
            .values(
                decks.map((row) => ({
                    deckId: String(row["deck_id"]),
                    course: String(row["course"]),
                    sortIndex: Number(row["sort_index"]),
                    liveVersion: String(row["live_version"]),
                    difficulty: String(row["difficulty"]),
                    titles: row["titles"],
                    descriptions: row["descriptions"],
                    moduleRefs: row["module_refs"],
                    tracks: row["tracks"],
                    cardCount: Number(row["card_count"]),
                    updatedAt: now,
                })),
            )
            .orIgnore()
            .execute()
    }
}
