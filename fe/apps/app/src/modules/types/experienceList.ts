import type { DataSlot, SlotLabels } from "@starci-next/ui"
import type { ExperienceListView } from "./experience"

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
    readonly returnedNote: string
    readonly sendHint: string
    readonly editVi: string
    readonly editEn: string
    readonly reopen: string
    readonly shown: string
    readonly shownHint: string
    readonly codeLabel: string
    readonly copyLink: string
    readonly copiedLink: string
    readonly waitingTitle: string
    readonly itemsTitle: string
    readonly editorTitle: string
    readonly editorClose: string
    readonly editorCancel: string
    readonly clearFilters: string
    readonly claimAction: string
    readonly claimRetry: string
}

/** Actions handled by {@link ExperienceListBase}. */
export type ExperienceListActions = {
    readonly retry: () => void
    readonly selectTab: (tab: string) => void
    readonly selectSource: (source: string) => void
    readonly editLine: (itemId: string, locale: "vi" | "en", text: string) => void
    readonly startEdit: (itemId: string) => void
    readonly send: (itemId: string) => void
    readonly toggleShown: (itemId: string) => void
    readonly copyLink: (itemId: string, url: string) => void
    readonly claim: (patternId: string) => void
    readonly closeEditor: () => void
    readonly clearFilters: () => void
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
    /** What the learner still needs to be referred for jobs, or undefined once they have it. */
    readonly hiringGate: string | undefined
    readonly tabs: ReadonlyArray<ExperienceTabItem> | undefined
    readonly tab: string
    readonly source: string
    /** The item whose line is being edited in the dialog. */
    readonly editorId: string | undefined
}

/** Props for {@link ExperienceListBase}. */
export type ExperienceListBaseProps = {
    readonly props: ExperienceListData
    readonly on: ExperienceListActions
}
