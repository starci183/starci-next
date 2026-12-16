import type {
    ReviewCardBack,
    ReviewCardFront,
    ReviewLevel,
    ReviewLocale,
    ReviewSource,
    ReviewStatus,
} from "../review.contracts"

/** A learner's state for an item. */
export interface StateRow {
    /** The item. */
    item_id: string
    /** Flashcard or retrieval. */
    source: ReviewSource
    /** The status. */
    status: ReviewStatus
    /** The ladder step. */
    step: number
    /** The due day, yyyy-mm-dd. */
    due_on: string
    /** The deck of a card. */
    deck_id: string | null
    /** The lesson of a retrieval item. */
    lesson_id: string | null
    /** The retrieval activity. */
    activity_id: string | null
    /** The lesson version of a retrieval item. */
    lesson_version: string | null
    /** The newest stored revision. */
    last_revision: number
    /** The revision whose answer was revealed. */
    flipped_revision: number
}

/** A card of the live version of its deck. */
export interface CardRow {
    /** The item. */
    item_id: string
    /** The deck. */
    deck_id: string
    /** The level. */
    level: ReviewLevel
    /** The code language. */
    langs: string | null
    /** The front by locale. */
    front: Readonly<Record<ReviewLocale, ReviewCardFront>>
    /** The back by locale. */
    back: Readonly<Record<ReviewLocale, ReviewCardBack>>
    /** The deck titles by locale. */
    deck_titles: Readonly<Record<ReviewLocale, string>>
}
