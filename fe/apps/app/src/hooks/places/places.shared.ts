import {
    AgentsGlyph,
    EssentialsGlyph,
    LearnGlyph,
    PracticeGlyph,
    ProfileGlyph,
    ProjectsGlyph,
    ReviewGlyph,
} from "@starci-next/ui"
import { APP_ROUTES } from "@/modules/routes"
import type { AppSidebarEntry } from "@/modules/types"

/** One destination: its message key, the route it opens and the glyph that stands for it. */
export type Destination = {
    readonly id: "learn" | "essentials" | "projects" | "harness" | "practice" | "review" | "profile"
    readonly route: string
    readonly source: AppSidebarEntry["source"]
}

/** The place a learner starts from. */
export const START: ReadonlyArray<Destination> = [{ id: "learn", route: APP_ROUTES.home, source: LearnGlyph }]

/** The learning areas. */
export const AREAS: ReadonlyArray<Destination> = [
    { id: "essentials", route: APP_ROUTES.essentials, source: EssentialsGlyph },
    { id: "projects", route: APP_ROUTES.projects, source: ProjectsGlyph },
    { id: "harness", route: APP_ROUTES.harness, source: AgentsGlyph },
]

/** The drills (Practice, Review) are hidden for now. */
export const DRILLS_HIDDEN = true

/** The drills group. */
export const DRILLS: ReadonlyArray<Destination> = [
    { id: "practice", route: APP_ROUTES.practice, source: PracticeGlyph },
    { id: "review", route: APP_ROUTES.review, source: ReviewGlyph },
]

/** The reader's own places. */
export const MINE: ReadonlyArray<Destination> = [{ id: "profile", route: APP_ROUTES.profile, source: ProfileGlyph }]

/** The pages that sit under Profile without being below its route: progress, verified experience, the Premium plan and the devices. */
const PROFILE_PAGES: ReadonlyArray<string> = [
    APP_ROUTES.progress,
    APP_ROUTES.experience,
    APP_ROUTES.reviewQueue,
    APP_ROUTES.premium,
    APP_ROUTES.devices,
    APP_ROUTES.connect,
]

/** The pages reached from Learn that have no line of their own in the menu: they keep Learn marked. */
const LEARN_PAGES: ReadonlyArray<string> = [
    APP_ROUTES.pathsChoose,
    APP_ROUTES.incidents,
    ...(DRILLS_HIDDEN ? [APP_ROUTES.practice, APP_ROUTES.review] : []),
]

/** True when the localized pathname is the route (or, unless exact, below it); the locale prefix is dropped first. */
export const isOnRoute = (pathname: string, route: string, exact: boolean): boolean => {
    const bare = pathname.replace(/^\/(vi|en)(?=\/|$)/u, "") || "/"
    return exact ? bare === route : bare === route || bare.startsWith(`${route}/`)
}

/** The destination the page belongs to: a page that is not below any route keeps the one it was reached from. */
export const selectedPlaceOf = (pathname: string): Destination["id"] | undefined => {
    const isUnder = (routes: ReadonlyArray<string>): boolean =>
        routes.some((route) => isOnRoute(pathname, route, false))
    if (isUnder(PROFILE_PAGES)) return "profile"
    if (isUnder(LEARN_PAGES)) return "learn"
    return [...START, ...AREAS, ...DRILLS, ...MINE].find((d) => isOnRoute(pathname, d.route, d.id === "learn"))?.id
}

/** True where the reader is answering, on the page of one exercise or in a review session: the phone's bar leaves it, and the page's breadcrumbs are the way out. */
export const isAnswering = (pathname: string): boolean =>
    /^(\/(vi|en))?\/practice\/(?!patterns(\/|$))[^/]+/u.test(pathname) ||
    isOnRoute(pathname, APP_ROUTES.reviewSession, true)
