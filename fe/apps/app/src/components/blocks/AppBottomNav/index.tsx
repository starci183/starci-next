"use client"

import { isSolvingExercise, useAppPlaces } from "@/hooks/places"
import { AppBottomNavBase } from "./component"

/** The phone's way between the places of the app; a screen where an exercise is being solved goes without it. */
export const AppBottomNav = () => {
    const places = useAppPlaces()
    if (isSolvingExercise(places.pathname)) return null
    return (
        <AppBottomNavBase
            props={{ items: places.groups.flatMap((group) => group.items), selectedKey: places.selectedKey }}
            on={{ go: places.go }}
        />
    )
}
