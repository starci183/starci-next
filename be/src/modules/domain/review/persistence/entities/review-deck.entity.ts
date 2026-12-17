import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"
import type { ReviewLocale } from "../../review.contracts"

@Entity("review_decks")
/** One deck: its live version and what the picker shows. */
export class ReviewDeckEntity {
    /** The deck id, course folder and deck folder. */
    @Column({ name: "deck_id", type: "text" })
    deckId!: string

    /** The course folder. */
    @Column({ name: "course", type: "text" })
    course!: string

    /** The position in the course. */
    @Column({ name: "sort_index", type: "integer" })
    sortIndex!: number

    /** The live version label. */
    @Column({ name: "live_version", type: "text" })
    liveVersion!: string

    /** The difficulty the teacher wrote. */
    @Column({ name: "difficulty", type: "varchar", length: 16 })
    difficulty!: string

    /** The titles by locale. */
    @Column({ name: "titles", type: "jsonb" })
    titles!: Readonly<Record<ReviewLocale, string>>

    /** The descriptions by locale. */
    @Column({ name: "descriptions", type: "jsonb" })
    descriptions!: Readonly<Record<ReviewLocale, string>>

    /** The lesson modules the deck belongs to. */
    @Column({ name: "module_refs", type: "jsonb" })
    moduleRefs!: ReadonlyArray<string>

    /** The outcome tracks that use the deck. */
    @Column({ name: "tracks", type: "jsonb" })
    tracks!: ReadonlyArray<string>

    /** The cards of the live version. */
    @Column({ name: "card_count", type: "integer" })
    cardCount!: number

    /** When the live version was stored. */
    @Column({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date

    /** The surrogate key; the former key is the unique `<table>_natural_key`. */
    @PrimaryGeneratedColumn("uuid", { name: "id" })
    id!: string
}
