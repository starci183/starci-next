"use client"

import { isAnswering, useAppPlaces } from "@/hooks/places"
import { AppBottomNavBase } from "./component"

/** The phone's way between the places of the app; an exercise and a review session, where the reader is answering, go without it. */
export const AppBottomNav = () => {
    const places = useAppPlaces()
    if (isAnswering(places.pathname)) return null
    return (
        <AppBottomNavBase
            props={{ items: places.groups.flatMap((group) => group.items), selectedKey: places.selectedKey }}
            on={{ go: places.go }}
        />
    )
}
