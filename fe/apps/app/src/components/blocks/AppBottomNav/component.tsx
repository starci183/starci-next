import { BottomNav } from "@starci/grammar/common"
import type { AppSidebarEntry } from "@/modules/types"

/** The places of the phone's bar and the one the reader is on. */
interface AppBottomNavData {
    readonly items: ReadonlyArray<AppSidebarEntry>
    readonly selectedKey: string | undefined
}

/** The way to a place of the bar. */
interface AppBottomNavActions {
    readonly go: (id: string) => void
}

/** What the phone's bar is drawn from and the command it sends. */
export interface AppBottomNavBaseProps {
    readonly props: AppBottomNavData
    readonly on: AppBottomNavActions
}

/** Draws the phone's bottom bar with the Grammar `BottomNav`: the places a learner uses every day, each a glyph and its name. */
export const AppBottomNavBase = (props: AppBottomNavBaseProps) => (
    <BottomNav
        items={props.props.items.map((entry) => ({ id: entry.id, label: entry.label, source: entry.source }))}
        {...(props.props.selectedKey === undefined ? {} : { selectedKey: props.props.selectedKey })}
        onAction={props.on.go}
    />
)
