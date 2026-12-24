import { EXPERIENCE_TABS, type ExperienceDrafts, type ExperienceWords } from "@/hooks/experience"
import type { ExperienceCardView, ExperienceListView } from "@/modules/types"

/** One card of the skeleton: the geometry of a settled row, its words never read. */
const placeholderCardOf = (itemId: string): ExperienceCardView => ({
    itemId,
    source: " ".repeat(10),
    state: " ".repeat(12),
    runState: undefined,
    dateText: " ".repeat(20),
    title: " ".repeat(40),
    subtitle: undefined,
    tags: [],
    returnNote: undefined,
    note: undefined,
    edit: undefined,
    verified: undefined,
    notice: undefined,
    isBusy: false,
    isEditing: false,
    isReturned: false,
})

/** The list SlotView hands the render while the first read loads. */
export const EXPERIENCE_PLACEHOLDER: ExperienceListView = {
    meta: "",
    tabs: [],
    sources: [],
    // One item that waits on the learner and two settled ones, so the skeleton has both lists.
    cards: [
        { ...placeholderCardOf("placeholder-a"), isReturned: true },
        placeholderCardOf("placeholder-b"),
        placeholderCardOf("placeholder-c"),
    ],
    ways: undefined,
    claims: [],
    confirmLine: undefined,
}

/**
 * The state tabs of the header. While the first read loads they stand with blank counts (the page's skeleton is the drawing with items); a learner
 * with no item at all, or a failed read, has none.
 */
export const experienceTabsOf = (
    settled: ExperienceListView | undefined,
    isLoading: boolean,
    allLabel: string,
    stateLabel: ExperienceWords["state"],
): ExperienceListView["tabs"] | undefined => {
    if (settled !== undefined && settled.ways === undefined) return settled.tabs
    if (!isLoading) return undefined
    return EXPERIENCE_TABS.map((id) => ({ id, label: id === "all" ? allLabel : stateLabel(id), count: 0 }))
}

/** What the learner has chosen, typed and is waiting on. */
export interface ExperienceUiState {
    readonly tab: string
    readonly source: string
    readonly drafts: ExperienceDrafts
    readonly editing: ReadonlySet<string>
    readonly busy: string | undefined
    readonly claimBusy: string | undefined
    readonly confirmId: string | undefined
    readonly copiedId: string | undefined
    readonly editorId: string | undefined
    readonly failures: Readonly<Record<string, string>>
}

/** The page as it opens: every source, nothing typed, nothing waiting. */
export const INITIAL_EXPERIENCE_UI: ExperienceUiState = {
    tab: "all",
    source: "all",
    drafts: {},
    editing: new Set(),
    busy: undefined,
    claimBusy: undefined,
    confirmId: undefined,
    copiedId: undefined,
    editorId: undefined,
    failures: {},
}
