"use client"

import type { useTranslations } from "next-intl"
import type { Dispatch, SetStateAction } from "react"
import { failureCodeOf } from "@/hooks/experience"
import {
    useMutateClaimPracticeExperienceSwr,
    useMutateShowExperienceSwr,
    useMutateSubmitExperienceSwr,
    type useQueryLearnerProgressSwr,
    type useQueryMyExperienceSwr,
} from "@/hooks/swr"
import { useRefusalToast } from "@/modules/toast"
import type { ExperienceListActions } from "@/modules/types"
import type { ExperienceUiState } from "./experienceList.shared"

/** The refusal codes a learner's write is worded with; any other refusal reads as a failed send. */
const LEARNER_REFUSALS: ReadonlySet<string> = new Set([
    "CAREER_PREMIUM_REQUIRED",
    "CAREER_LINE_SLOT_CHANGED",
    "CAREER_RESUBMIT_UNCHANGED",
    "CAREER_STATE_CONFLICT",
    "CAREER_NOT_VERIFIED",
])

/** What closes the editor and what shows every item again. */
const viewActionsOf = (setUi: Dispatch<SetStateAction<ExperienceUiState>>) => ({
    closeEditor: () => setUi((prev) => ({ ...prev, editorId: undefined })),
    clearFilters: () => setUi((prev) => ({ ...prev, tab: "all", source: "all" })),
})

/** What the writes of the page read and change. */
type ExperienceActionsInput = {
    readonly t: ReturnType<typeof useTranslations>
    readonly read: ReturnType<typeof useQueryMyExperienceSwr>
    readonly progress: ReturnType<typeof useQueryLearnerProgressSwr>
    readonly ui: ExperienceUiState
    readonly setUi: Dispatch<SetStateAction<ExperienceUiState>>
}

/** Everything the learner does on the Experience page: filters, edits, sends, shows, copies and claims. */
export const useExperienceListActions = (input: ExperienceActionsInput): ExperienceListActions => {
    const { t, read, progress, ui, setUi } = input
    const submit = useMutateSubmitExperienceSwr()
    const show = useMutateShowExperienceSwr()
    const claimer = useMutateClaimPracticeExperienceSwr()
    const { refuse, closeLast } = useRefusalToast()
    const patch = (next: Partial<ExperienceUiState>): void => setUi((prev) => ({ ...prev, ...next }))
    const failed = (error: unknown, otherKey = "failure.other"): void => {
        const code = failureCodeOf(error)
        refuse({ title: t(LEARNER_REFUSALS.has(code) ? `failure.${code}` : otherKey) })
    }
    const run = async (itemId: string, write: () => Promise<unknown>): Promise<void> => {
        closeLast()
        patch({ busy: itemId })
        try {
            await write()
            await read.mutate()
        } catch (error: unknown) {
            failed(error)
        } finally {
            patch({ busy: undefined })
        }
    }
    const itemOf = (itemId: string) => read.data?.items.find((item) => item.itemId === itemId)
    const lineOf = (itemId: string) => ui.drafts[itemId] ?? itemOf(itemId)?.line ?? itemOf(itemId)?.draftLine
    return {
        retry: () => void read.mutate(),
        selectTab: (tab) => patch({ tab }),
        selectSource: (source) => patch({ source }),
        editLine: (itemId, lineLocale, text) => {
            const base = lineOf(itemId) ?? { vi: "", en: "" }
            setUi((prev) => ({
                ...prev,
                drafts: { ...prev.drafts, [itemId]: { vi: base.vi, en: base.en, [lineLocale]: text } },
            }))
        },
        startEdit: (itemId) =>
            setUi((prev) => ({ ...prev, editing: new Set([...prev.editing, itemId]), editorId: itemId })),
        ...viewActionsOf(setUi),
        send: (itemId) => {
            const line = lineOf(itemId)
            if (line === undefined || line === null) {
                patch({ editorId: undefined })
                return
            }
            // The editor closes only once the line is taken, so a refused send keeps what was typed.
            void run(itemId, async () => {
                await submit.trigger({ itemId, line: { vi: line.vi, en: line.en } })
                setUi((prev) => (prev.editorId === itemId ? { ...prev, editorId: undefined } : prev))
            })
        },
        toggleShown: (itemId) => {
            const item = itemOf(itemId)
            if (item !== undefined) void run(itemId, () => show.trigger({ itemId, shownPublicly: !item.shownPublicly }))
        },
        copyLink: (itemId, url) => void navigator.clipboard.writeText(url).then(() => patch({ copiedId: itemId })),
        claim: (patternId) => {
            closeLast()
            patch({ claimBusy: patternId })
            void claimer
                .trigger({ patternId })
                .then(() => Promise.all([read.mutate(), progress.mutate()]))
                .catch((error: unknown) => failed(error, "claims.failed"))
                .finally(() => patch({ claimBusy: undefined }))
        },
    }
}
