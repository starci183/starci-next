import type { DataSlot, SlotLabels } from "@starci-next/ui"
import type { ExperienceCardView, ExperienceListView } from "./experience"

/** The fixed words of the experience list page. */
export type ExperienceListLabels = {
    readonly title: string
    readonly loading: string
    readonly crumbLabel: string
    readonly crumbProfile: string
    readonly crumbHref: string
    readonly tabsLabel: string
    readonly sourcesLabel: string
    readonly firstTitle: string
    readonly firstText: string
    readonly waysLabel: string
    readonly emptyTabTitle: string
    readonly emptyTabText: string
    readonly showAll: string
    readonly returnedNote: string
    readonly sendHint: string
    readonly editVi: string
    readonly editEn: string
    readonly reopen: string
    readonly shown: string
    readonly hidden: string
    readonly copyLink: string
    readonly copiedLink: string
    readonly confirmTitle: string
    readonly confirmText: string
    readonly confirmAction: string
    readonly confirmCancel: string
    readonly claimsTitle: string
    readonly claimAction: string
}

/** Actions handled by {@link ExperienceListBase}. */
export type ExperienceListActions = {
    readonly retry: () => void
    readonly selectTab: (tab: string) => void
    readonly selectSource: (source: string) => void
    readonly editLine: (itemId: string, locale: "vi" | "en", text: string) => void
    readonly startEdit: (itemId: string) => void
    readonly askSend: (itemId: string) => void
    readonly confirmSend: () => void
    readonly cancelSend: () => void
    readonly toggleShown: (itemId: string) => void
    readonly copyLink: (itemId: string, url: string) => void
    readonly claim: (patternId: string) => void
}

/** One state tab item in the experience list header. */
export interface ExperienceTabItem {
    readonly id: string
    readonly label: string
    readonly count: number
}

/** Resolved view data for {@link ExperienceListBase}. */
export interface ExperienceListData {
    readonly slot: DataSlot<ExperienceListView>
    readonly placeholder: ExperienceListView
    readonly slotLabels: SlotLabels
    readonly labels: ExperienceListLabels
    readonly meta: string | undefined
    readonly tabs: ReadonlyArray<ExperienceTabItem> | undefined
    readonly confirmLine: string | undefined
    readonly tab: string
    readonly source: string
    readonly isConfirmOpen: boolean
}

/** Props for {@link ExperienceListBase}. */
export type ExperienceListBaseProps = {
    readonly props: ExperienceListData
    readonly on: ExperienceListActions
}

/** Props for card sub-sections that do not need a loading flag. */
export interface ExperienceCardPartProps {
    readonly card: ExperienceCardView
    readonly labels: ExperienceListLabels
    readonly on: ExperienceListActions
}
