import { readFileSync } from "node:fs"
import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"

const REVIEW = sql`
    with versions as (
        insert into public.review_deck_versions (deck_id, version, content_hash, source_hashes, imported_at)
        select deck_id, version, content_hash, source_hashes, now()
        from jsonb_populate_recordset(null::public.review_deck_versions, $1::jsonb -> 'review_deck_versions')
        on conflict (deck_id, version) do nothing
    ), cards as (
        insert into public.review_cards (item_id, version, deck_id, sort_index, level, langs, front, back)
        select item_id, version, deck_id, sort_index, level, langs, front, back
        from jsonb_populate_recordset(null::public.review_cards, $1::jsonb -> 'review_cards')
        on conflict (item_id, version) do nothing
    )
    insert into public.review_decks
        (deck_id, course, sort_index, live_version, difficulty, titles, descriptions, module_refs, tracks, card_count, updated_at)
    select deck_id, course, sort_index, live_version, difficulty, titles, descriptions, module_refs, tracks, card_count, now()
    from jsonb_populate_recordset(null::public.review_decks, $1::jsonb -> 'review_decks')
    on conflict (deck_id) do nothing
`

/** Loads the exact review data of the dev stack on the isolated test connection. */
export const persistReview = async (manager: EntityManager | undefined, path: string): Promise<void> => {
    await manager?.query(REVIEW, [readFileSync(path, "utf8")])
}
