"use client"

import { useTranslations } from "next-intl"
import { isOnRoute, useAppPlaces } from "@/hooks/places"
import { useRailCollapsed } from "@/hooks/rail"
import { APP_ROUTES } from "@/modules/routes"
import { AppSidebarBase } from "./component"

/**
 * The sidebar of a wide screen: the destinations of the whole product with the page the reader is on marked; navigation only (the plan is in
 * the top bar). A phone has the bottom bar instead. Hidden on the sign-in screens, which draw their own centred brand.
 */
export const AppSidebar = () => {
    const t = useTranslations("app.shell")
    const places = useAppPlaces()
    const rail = useRailCollapsed()
    if (isOnRoute(places.pathname, APP_ROUTES.signIn, false)) return null
    return (
        <AppSidebarBase
            props={{
                label: t("sidebarLabel"),
                groups: places.groups,
                selectedKey: places.selectedKey,
                collapse: {
                    isCollapsed: rail.isCollapsed,
                    collapseLabel: t("collapseRail"),
                    expandLabel: t("expandRail"),
                    onChange: rail.setCollapsed,
                },
            }}
            on={{ go: places.go }}
        />
    )
}
