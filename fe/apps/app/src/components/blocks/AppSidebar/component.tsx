import { Sidebar, type SidebarGroup } from "@starci/grammar/common"
import { CollapseGlyph, ExpandGlyph, LockIcon } from "@starci-next/ui"
import type { AppSidebarBaseProps } from "@/modules/types"

/** Draws the white sidebar as the NIVO console sidebar (ConsoleSidebar): the collapse button, the destinations in their groups with the current one marked (navigation only, no footer: the plan lives in the top bar). */
export const AppSidebarBase = (props: AppSidebarBaseProps) => {
    const { collapse } = props.props
    const groups: ReadonlyArray<SidebarGroup> = props.props.groups.map((group) => ({
        id: group.id,
        ...(group.label === undefined ? {} : { label: group.label }),
        items: group.items.map((entry) => ({
            id: entry.id,
            label: entry.label,
            source: entry.source,
            ...(entry.badge === undefined || entry.badge === 0
                ? {}
                : { badge: entry.badge, ...(entry.badgeLabel === undefined ? {} : { badgeLabel: entry.badgeLabel }) }),
            ...(entry.isLocked === true ? { trailing: <LockIcon label={entry.lockedLabel ?? ""} /> } : {}),
        })),
    }))
    return (
        <Sidebar
            label={props.props.label}
            groups={groups}
            presentation="rail"
            {...(props.props.selectedKey === undefined ? {} : { selectedKey: props.props.selectedKey })}
            isCollapsed={collapse.isCollapsed}
            collapseLabel={collapse.collapseLabel}
            expandLabel={collapse.expandLabel}
            toggleSource={collapse.isCollapsed ? ExpandGlyph : CollapseGlyph}
            onCollapsedChange={collapse.onChange}
            onAction={props.on.go}
        />
    )
}
