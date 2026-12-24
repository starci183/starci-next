"use client"

import type { LearnerProgress, MyExperienceView } from "@/hooks/swr"
import { localized } from "@/modules/course-lesson"
import type { ExperienceListView } from "@/modules/types"
import {
    claimsIn,
    EXPERIENCE_SOURCES,
    EXPERIENCE_TABS,
    experienceClaimsOf,
    experienceEventLineOf,
    experienceWaysOf,
    plainLineOf,
    sourceOfPart,
} from "./experience.shared"
import {
    useExperienceCards,
    type ExperienceCardContext,
    type ExperienceCards,
    type ExperienceCardState,
    type ItemRead,
} from "./useExperienceCards"

/** The state tab and the source the learner looks at. */
type ExperienceListViewOfChoice = { readonly tab: string; readonly source: string }

/** The line the learner is about to send, as they last wrote it; none while no question is open. */
const confirmLineOf = (read: MyExperienceView, context: ExperienceCardContext): string | undefined => {
    if (context.confirmId === undefined) return undefined
    const item = read.items.find((each) => each.itemId === context.confirmId)
    const draft = context.drafts[context.confirmId] ?? item?.line ?? item?.draftLine
    return draft === undefined || draft === null ? undefined : plainLineOf(localized(draft, context.locale))
}

/**
 * The list as it is drawn: the event line, the tabs with their counts, the source choice and the rows of the chosen tab and source.
 * Every number is the number of rows it opens, the patterns to claim included.
 */
const experienceListViewOf = (
    read: MyExperienceView,
    choice: ExperienceListViewOfChoice,
    patterns: LearnerProgress["practice"],
    { context, cardOf }: ExperienceCards,
): ExperienceListView => {
    const { copy, words } = context
    const inSource = (item: ItemRead): boolean => choice.source === "all" || sourceOfPart(item.part) === choice.source
    const inTab = (item: ItemRead): boolean => choice.tab === "all" || item.state === choice.tab
    const claims = experienceClaimsOf(read, patterns, copy.claimText, context.claimBusy)
    const countOf = (id: string): number =>
        read.items.filter((item) => inSource(item) && (id === "all" || item.state === id)).length +
        claimsIn(claims, id, choice.source).length
    const sourceCountOf = (id: string): number =>
        read.items.filter((item) => inTab(item) && (id === "all" || sourceOfPart(item.part) === id)).length +
        claimsIn(claims, choice.tab, id).length
    return {
        meta: experienceEventLineOf(read, copy),
        tabs: EXPERIENCE_TABS.map((id) => ({
            id,
            label: id === "all" ? copy.tabAll : words.state(id),
            count: countOf(id),
        })),
        sources: EXPERIENCE_SOURCES.map((id) => ({
            id,
            label: id === "all" ? copy.sourceAll : words.part(id),
            count: sourceCountOf(id),
        })),
        cards: read.items.filter((item) => inSource(item) && inTab(item)).map((item) => cardOf(item)),
        ways: read.items.length === 0 ? experienceWaysOf(copy.ways) : undefined,
        claims: claimsIn(claims, choice.tab, choice.source).map((claim) => {
            const notice = context.failures[claim.patternId]
            return notice === undefined ? claim : { ...claim, notice }
        }),
        confirmLine: confirmLineOf(read, context),
    }
}

/** The mapping of the learner's read to the list as it is drawn, in the reader's words. */
export const useExperienceListView = (): ((
    read: MyExperienceView,
    choice: ExperienceListViewOfChoice,
    patterns: LearnerProgress["practice"],
    state: ExperienceCardState,
) => ExperienceListView) => {
    const cardsOf = useExperienceCards()
    return (read, choice, patterns, state) => experienceListViewOf(read, choice, patterns, cardsOf(state))
}
