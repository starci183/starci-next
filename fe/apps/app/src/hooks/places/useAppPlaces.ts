"use client"

import { navigation } from "@starci-next/i18n/navigation"
import { useTranslations } from "next-intl"
import { useSession } from "@/hooks/auth"
import { useLocalizedPathname } from "@/hooks/locale"
import { useViewerPlan } from "@/hooks/plan"
import type { AppSidebarEntry, AppSidebarGroupShape } from "@/modules/types"
import { AREAS, DRILLS, DRILLS_HIDDEN, MINE, selectedPlaceOf, START, type Destination } from "./places.shared"

/** The places of the app as the reader meets them: in their groups, the one they are on and the way to each. */
export type AppPlaces = {
    readonly pathname: string
    readonly groups: ReadonlyArray<AppSidebarGroupShape>
    readonly selectedKey: string | undefined
    readonly go: (id: string) => void
}

/** Resolves the destinations of the whole product, for the rail on a wide screen and the bar on a phone. */
export const useAppPlaces = (): AppPlaces => {
    const t = useTranslations("app.shell")
    const session = useSession()
    const plan = useViewerPlan()
    const pathname = useLocalizedPathname()
    const router = navigation.useRouter()
    const isLocked = (d: Destination): boolean =>
        d.id === "projects" && session.status === "signed-in" && plan === "free"
    const entriesOf = (list: ReadonlyArray<Destination>): ReadonlyArray<AppSidebarEntry> =>
        list.map((d) => ({
            id: d.id,
            label: t(`nav.${d.id}`),
            source: d.source,
            ...(isLocked(d) ? { isLocked: true, lockedLabel: t("premiumLocked") } : {}),
        }))
    return {
        pathname,
        groups: [
            { id: "start", items: entriesOf(START) },
            { id: "areas", label: t("areasGroup"), items: entriesOf(AREAS) },
            // Practice and Review are hidden for now; their routes stay, and the group can be restored here.
            ...(DRILLS_HIDDEN ? [] : [{ id: "drills", label: t("drillsGroup"), items: entriesOf(DRILLS) }]),
            { id: "mine", label: t("mineGroup"), items: entriesOf(MINE) },
        ],
        selectedKey: selectedPlaceOf(pathname),
        go: (id) => {
            const destination = [...START, ...AREAS, ...DRILLS, ...MINE].find((d) => d.id === id)
            if (destination !== undefined) router.push(destination.route)
        },
    }
}
