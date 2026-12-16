import { readFileSync } from "node:fs"
import { TestWorldError, TestWorldErrorCode } from "@starci/test-world"
import type { EntityManager } from "typeorm"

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
            .createQueryBuilder()
            .insert()
            .into("review_deck_versions")
            .values(versions.map((row) => ({ ...row, imported_at: now })))
            .orIgnore()
            .execute()
    }
    if (cards.length > 0) {
        await manager.createQueryBuilder().insert().into("review_cards").values(cards).orIgnore().execute()
    }
    if (decks.length > 0) {
        await manager
            .createQueryBuilder()
            .insert()
            .into("review_decks")
            .values(decks.map((row) => ({ ...row, updated_at: now })))
            .orIgnore()
            .execute()
    }
}
