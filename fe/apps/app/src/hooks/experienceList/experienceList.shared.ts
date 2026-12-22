import { EXPERIENCE_TABS, type ExperienceWords } from "@/hooks/experience"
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
