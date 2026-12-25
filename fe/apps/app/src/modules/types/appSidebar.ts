import type { IconSource } from "@starci/grammar/common"

/** One destination of the sidebar: its id, words and glyph. */
export interface AppSidebarEntry {
    readonly id: string
    readonly label: string
    readonly source: IconSource
    /** A count beside the label (the cards due for review). */
    readonly badge?: number
    /** The words that name the badge for assistive technology. */
    readonly badgeLabel?: string
    /** True when the destination needs Premium the reader does not have: the lock shows beside the label and the page keeps its own paywall. */
    readonly isLocked?: boolean
    readonly lockedLabel?: string
}

/** One group of destinations, with its small label when it has one. */
export interface AppSidebarGroupShape {
    readonly id: string
    readonly label?: string
    readonly items: ReadonlyArray<AppSidebarEntry>
}

/** The sidebar's collapse command and words (the wide rail collapses to icons only). */
export interface AppSidebarCollapse {
    readonly isCollapsed: boolean
    readonly collapseLabel: string
    readonly expandLabel: string
    readonly onChange: (collapsed: boolean) => void
}

type AppSidebarBasePropsOn = {
    readonly go: (id: string) => void
}

type AppSidebarBasePropsProps = {
    readonly label: string
    readonly groups: ReadonlyArray<AppSidebarGroupShape>
    readonly selectedKey: string | undefined
    /** The rail collapse. */
    readonly collapse: AppSidebarCollapse
}

/** Copy, state and actions supplied by the connected sidebar block. */
export interface AppSidebarBaseProps {
    readonly props: AppSidebarBasePropsProps
    readonly on: AppSidebarBasePropsOn
}
