"use client"

import { useLocale } from "next-intl"
import type { LearnerProgress, MyExperienceView } from "@/hooks/swr"
import { localized } from "@/modules/course-lesson"
import { verifyPath } from "@/modules/routes"
import type { ExperienceCardView, ExperienceChip, ExperienceListView } from "@/modules/types"
import {
    EXPERIENCE_SOURCES,
    EXPERIENCE_TABS,
    experienceClaimsOf,
    experienceEventLineOf,
    experienceWaysOf,
    isSendable,
    plainLineOf,
    sourceOfPart,
    runStateOf,
} from "./experience.shared"
import { useExperienceListCopy, type ExperienceListCopy } from "./useExperienceListCopy"
import { useExperienceWords, type ExperienceWords } from "./useExperienceWords"

/** One item of the read. */
type ItemRead = MyExperienceView["items"][number]

type ExperienceDrafts2 = { readonly vi: string; readonly en: string }

/** A line the learner is editing, per item. */
export type ExperienceDrafts = Readonly<Record<string, ExperienceDrafts2>>

/** What the cards of the list need beyond the item: the words, the drafts, the item being written and the failures. */
type ExperienceCardContext = {
    readonly copy: ExperienceListCopy
    readonly words: ExperienceWords
    readonly locale: string
    readonly drafts: ExperienceDrafts
    readonly busy: string | undefined
    readonly failures: Readonly<Record<string, string>>
    readonly editing: ReadonlySet<string>
    readonly copiedId: string | undefined
    readonly origin: string
    readonly confirmId: string | undefined
    readonly claimBusy: string | undefined
}

/** The date at the head's end of a card: who signed it when, or when it was sent, graded, returned or revoked. */
const dateTextOf = (item: ItemRead, context: ExperienceCardContext): string => {
    const { copy, words } = context
    if (item.state === "verified" && item.signature) {
        return copy.noteVerified(words.date(item.signature.signedAt), words.role(item.signature.role))
    }
    if (item.state === "pending-review" && item.dueAt)
        return copy.noteSent(words.date(item.updatedAt), words.date(item.dueAt))
    if (item.state === "ai-graded") return copy.noteGraded(words.date(item.updatedAt))
    if (item.state === "returned") return copy.noteReturned(words.date(item.updatedAt))
    if (item.state === "revoked") return copy.noteRevoked(words.date(item.revokedAt ?? item.updatedAt))
    return copy.noteNone
}

/** The chips under a title: the proofs it rests on. */
const tagsOf = (item: ItemRead, context: ExperienceCardContext): ReadonlyArray<ExperienceChip> =>
    item.evidence.map((evidence, index) => ({
        id: `${evidence.kind}-${index}`,
        label: context.words.evidence(evidence.kind),
    }))

/** The chips of the AI's grade and of the defense questions of a graded item. */
const gradeChipsOf = (item: ItemRead, copy: ExperienceListCopy): ReadonlyArray<ExperienceChip> => {
    const chips: Array<ExperienceChip> = []
    if (item.grade !== null) {
        const total = item.grade.criteria.length
        const passed = item.grade.criteria.filter((criterion) => criterion.level > 0).length
        chips.push({ id: "grade", label: copy.gradeChip(item.grade.result, passed, total) })
    }
    if (item.defenseQuestions.length > 0) {
        chips.push({ id: "defense", label: copy.defenseChip(item.defenseQuestions.length) })
    }
    return chips
}

/** The line that tells a pending or practising item what comes next. */
const noteOf = (item: ItemRead, copy: ExperienceListCopy): string | undefined => {
    if (item.state === "pending-review") return copy.pendingNote
    return item.state === "practising" ? copy.practisingNote : undefined
}

/** The card of one item, every word resolved. */
const cardOf = (item: ItemRead, context: ExperienceCardContext): ExperienceCardView => {
    const { copy, words, drafts } = context
    const line = item.line ?? item.draftLine
    const plain = line === null ? "" : plainLineOf(localized(line, context.locale))
    const draft = drafts[item.itemId] ?? (line === null ? undefined : { vi: line.vi, en: line.en })
    const isReturned = item.state === "returned"
    const isOpen = isReturned ? context.editing.has(item.itemId) : isSendable(item.state)
    return {
        itemId: item.itemId,
        source: words.part(item.part),
        state: words.state(item.state),
        runState: item.state === "pending-review" ? "pending" : runStateOf(item.state),
        dateText: dateTextOf(item, context),
        title: plain === "" ? item.subject : plain,
        subtitle:
            plain === "" || item.subjectLabel === null || item.subjectLabel === plain ? undefined : item.subjectLabel,
        tags: tagsOf(item, context),
        returnNote: isReturned ? (item.returnNote ?? undefined) : undefined,
        note: noteOf(item, copy),
        edit:
            isOpen && draft !== undefined
                ? {
                      ...draft,
                      sendLabel: copy.send,
                      chips: gradeChipsOf(item, copy),
                  }
                : undefined,
        verified:
            item.state === "verified"
                ? {
                      code: item.verificationCode,
                      url: `${context.origin}${verifyPath(item.verificationCode)}`,
                      isShown: item.shownPublicly,
                      isCopied: context.copiedId === item.itemId,
                  }
                : undefined,
        notice: context.failures[item.itemId],
        isBusy: context.busy === item.itemId,
        isEditing: isOpen,
        isReturned,
    }
}

type ExperienceListViewOfChoice = { readonly tab: string; readonly source: string }

/** The source a pattern to claim belongs to, whichever state tab is open. */
const CLAIM_SOURCE = "practice"

/**
 * The list as it is drawn: the event line, the tabs with their counts, the source choice and the rows of the chosen tab and source.
 * A pattern the learner may claim is a row of the list with no state yet: it is counted and shown under "all" and under its own
 * source, and under no state tab, so every number is the number of rows it opens.
 */
const experienceListViewOf = (
    read: MyExperienceView,
    choice: ExperienceListViewOfChoice,
    patterns: LearnerProgress["practice"],
    context: ExperienceCardContext,
): ExperienceListView => {
    const { copy, words } = context
    const inSource = (item: ItemRead): boolean => choice.source === "all" || sourceOfPart(item.part) === choice.source
    const inTab = (item: ItemRead): boolean => choice.tab === "all" || item.state === choice.tab
    const claims = experienceClaimsOf(read, patterns, copy.claimText, context.claimBusy)
    const claimsIn = (tab: string, source: string): typeof claims =>
        tab === "all" && (source === "all" || source === CLAIM_SOURCE) ? claims : []
    const countOf = (id: string): number =>
        read.items.filter((item) => inSource(item) && (id === "all" || item.state === id)).length +
        claimsIn(id, choice.source).length
    const sourceCountOf = (id: string): number =>
        read.items.filter((item) => inTab(item) && (id === "all" || sourceOfPart(item.part) === id)).length +
        claimsIn(choice.tab, id).length
    return {
        meta: experienceEventLineOf(read, countOf("verified"), copy),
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
        cards: read.items.filter((item) => inSource(item) && inTab(item)).map((item) => cardOf(item, context)),
        ways: read.items.length === 0 ? experienceWaysOf(copy.ways) : undefined,
        claims: claimsIn(choice.tab, choice.source).map((claim) => {
            const notice = context.failures[claim.patternId]
            return notice === undefined ? claim : { ...claim, notice }
        }),
        confirmLine:
            context.confirmId === undefined
                ? undefined
                : (() => {
                      const item = read.items.find((each) => each.itemId === context.confirmId)
                      const draft = context.drafts[context.confirmId] ?? item?.line ?? item?.draftLine ?? undefined
                      return draft === undefined ? undefined : plainLineOf(localized(draft, context.locale))
                  })(),
    }
}

/** What the list draws besides the read: the drafts, the editors open, the item being written, the refusals in words and the copy marks. */
export type ExperienceCardState = Pick<
    ExperienceCardContext,
    "drafts" | "busy" | "failures" | "editing" | "copiedId" | "origin" | "confirmId" | "claimBusy"
>

type ChoiceInput = { readonly tab: string; readonly source: string }

/** The mapping of the learner's read to the list as it is drawn, in the reader's words. */
export const useExperienceListView = (): ((
    read: MyExperienceView,
    choice: ChoiceInput,
    patterns: LearnerProgress["practice"],
    state: ExperienceCardState,
) => ExperienceListView) => {
    const copy = useExperienceListCopy()
    const words = useExperienceWords()
    const locale = useLocale()
    return (read, choice, patterns, state) =>
        experienceListViewOf(read, choice, patterns, { copy, words, locale, ...state })
}
