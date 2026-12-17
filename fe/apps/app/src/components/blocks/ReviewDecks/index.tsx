"use client"

import { useReviewDecksScreen } from "@/hooks/reviewHub"
import { ReviewDecksBase } from "./component"

/** The connected decks screen: reads the decks and hands the resolved screen to the presentational block. */
export const ReviewDecks = () => {
    const screen = useReviewDecksScreen()
    const note =
        screen.props.note === null
            ? null
            : {
                  title: screen.props.note.title,
                  text: screen.props.note.text,
                  tone: screen.props.note.isFailed ? ("negative" as const) : ("affirmative" as const),
              }
    return <ReviewDecksBase props={{ ...screen.props, note }} on={screen.on} />
}
