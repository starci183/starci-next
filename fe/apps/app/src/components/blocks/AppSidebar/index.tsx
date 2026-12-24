"use client"

import { navigation } from "@starci-next/i18n/navigation"
import {
    AgentsGlyph,
    EssentialsGlyph,
    LearnGlyph,
    PracticeGlyph,
    ProfileGlyph,
    ProjectsGlyph,
    ReviewGlyph,
} from "@starci-next/ui"
import { useTranslations } from "next-intl"
import { useSession } from "@/hooks/auth"
import { useViewerPlan } from "@/hooks/plan"
import { useRailCollapsed } from "@/hooks/rail"
import { useThemeSwitch } from "@/hooks/theme"
import { useLocaleSwitch, useLocalizedPathname } from "@/hooks/locale"
import { APP_ROUTES } from "@/modules/routes"
import type { AppSidebarEntry } from "@/modules/types"
import { AppSidebarBase } from "./component"

/** The drawing: the wide rail or the drawer. */
type AppSidebarProps = {
    readonly presentation: "rail" | "drawer"
}

/** One destination: its message key, the route it opens and the glyph that stands for it. */
type Destination = {
    readonly id: "learn" | "essentials" | "projects" | "harness" | "practice" | "review" | "profile"
    readonly route: string
    readonly source: AppSidebarEntry["source"]
}

const START: ReadonlyArray<Destination> = [{ id: "learn", route: APP_ROUTES.home, source: LearnGlyph }]

const AREAS: ReadonlyArray<Destination> = [
    { id: "essentials", route: APP_ROUTES.essentials, source: EssentialsGlyph },
    { id: "projects", route: APP_ROUTES.projects, source: ProjectsGlyph },
    { id: "harness", route: APP_ROUTES.harness, source: AgentsGlyph },
]

const DRILLS: ReadonlyArray<Destination> = [
    { id: "practice", route: APP_ROUTES.practice, source: PracticeGlyph },
    { id: "review", route: APP_ROUTES.review, source: ReviewGlyph },
]

/** The drills group (Practice, Review) is hidden for now. */
const DRILLS_HIDDEN = true

const MINE: ReadonlyArray<Destination> = [{ id: "profile", route: APP_ROUTES.profile, source: ProfileGlyph }]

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
const isOnRoute = (pathname: string, route: string, exact: boolean): boolean => {
    const bare = pathname.replace(/^\/(vi|en)(?=\/|$)/u, "") || "/"
    return exact ? bare === route : bare === route || bare.startsWith(`${route}/`)
}

/**
 * The sidebar: the destinations of the whole product with the page the reader is on marked; navigation only (the plan is in the top bar). Hidden on the
 * sign-in screens, which draw their own centred brand.
 */
export const AppSidebar = (props: AppSidebarProps) => {
    const t = useTranslations("app.shell")
    const session = useSession()
    const plan = useViewerPlan()
    const pathname = useLocalizedPathname()
    const router = navigation.useRouter()
    const language = useLocaleSwitch()
    const theme = useThemeSwitch()
    const rail = useRailCollapsed()
    if (isOnRoute(pathname, APP_ROUTES.signIn, false)) return null
    const all = [...START, ...AREAS, ...DRILLS, ...MINE]
    const isLocked = (d: Destination): boolean =>
        d.id === "projects" && session.status === "signed-in" && plan === "free"
    const entriesOf = (list: ReadonlyArray<Destination>): ReadonlyArray<AppSidebarEntry> =>
        list.map((d) => ({
            id: d.id,
            label: t(`nav.${d.id}`),
            source: d.source,
            ...(isLocked(d) ? { isLocked: true, lockedLabel: t("premiumLocked") } : {}),
        }))
    // A page that belongs to a destination without being below its route keeps that destination marked: Progress, Experience, Premium and Devices are part of Profile.
    const isUnder = (routes: ReadonlyArray<string>): boolean => routes.some((route) => isOnRoute(pathname, route, false))
    const belongsTo = isUnder(PROFILE_PAGES) ? "profile" : undefined
    const startsAt = isUnder(LEARN_PAGES) ? "learn" : undefined
    const selected = belongsTo ?? startsAt ?? all.find((d) => isOnRoute(pathname, d.route, d.id === "learn"))?.id
    return (
        <AppSidebarBase
            props={{
                label: t("sidebarLabel"),
                groups: [
                    { id: "start", items: entriesOf(START) },
                    { id: "areas", label: t("areasGroup"), items: entriesOf(AREAS) },
                    // Practice and Review are hidden for now; their routes stay, and the group can be restored here.
                    ...(DRILLS_HIDDEN ? [] : [{ id: "drills", label: t("drillsGroup"), items: entriesOf(DRILLS) }]),
                    { id: "mine", label: t("mineGroup"), items: entriesOf(MINE) },
                ],
                selectedKey: selected,
                presentation: props.presentation,
                ...(props.presentation === "rail"
                    ? {
                          collapse: {
                              isCollapsed: rail.isCollapsed,
                              collapseLabel: t("collapseRail"),
                              expandLabel: t("expandRail"),
                              onChange: rail.setCollapsed,
                          },
                      }
                    : {
                          controls: {
                              languageLabel: language.label,
                              locale: language.locale,
                              isLocalePending: language.isPending,
                              localeOptions: language.options,
                              themeLabel: theme.label,
                              isDark: theme.isDark,
                              onChooseLocale: language.choose,
                              onChooseDark: theme.change,
                          },
                      }),
            }}
            on={{
                go: (id) => {
                    const destination = all.find((d) => d.id === id)
                    if (destination !== undefined) router.push(destination.route)
                },
            }}
        />
    )
}
