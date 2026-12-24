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

/** What opens and closes the editor and the confirmation: leaving the confirmation returns to the line. */
const dialogActionsOf = (setUi: Dispatch<SetStateAction<ExperienceUiState>>) => ({
    closeEditor: () => setUi((prev) => ({ ...prev, editorId: undefined })),
    clearFilters: () => setUi((prev) => ({ ...prev, tab: "all", source: "all" })),
    askSend: (confirmId: string) => setUi((prev) => ({ ...prev, confirmId, editorId: undefined })),
    cancelSend: () => setUi((prev) => ({ ...prev, confirmId: undefined, editorId: prev.confirmId })),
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
    const patch = (next: Partial<ExperienceUiState>): void => setUi((prev) => ({ ...prev, ...next }))
    const failed = (itemId: string, error: unknown, otherKey = "failure.other"): void => {
        const code = failureCodeOf(error)
        setUi((prev) => ({
            ...prev,
            failures: { ...prev.failures, [itemId]: t(LEARNER_REFUSALS.has(code) ? `failure.${code}` : otherKey) },
        }))
    }
    const run = async (itemId: string, write: () => Promise<unknown>): Promise<void> => {
        setUi((prev) => ({ ...prev, busy: itemId, failures: { ...prev.failures, [itemId]: "" } }))
        try {
            await write()
            await read.mutate()
        } catch (error: unknown) {
            failed(itemId, error)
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
        ...dialogActionsOf(setUi),
        confirmSend: () => {
            patch({ confirmId: undefined })
            const line = ui.confirmId === undefined ? undefined : lineOf(ui.confirmId)
            if (ui.confirmId === undefined || line === undefined || line === null) return
            const confirmed = ui.confirmId
            void run(confirmed, () => submit.trigger({ itemId: confirmed, line: { vi: line.vi, en: line.en } }))
        },
        toggleShown: (itemId) => {
            const item = itemOf(itemId)
            if (item !== undefined) void run(itemId, () => show.trigger({ itemId, shownPublicly: !item.shownPublicly }))
        },
        copyLink: (itemId, url) => void navigator.clipboard.writeText(url).then(() => patch({ copiedId: itemId })),
        claim: (patternId) => {
            setUi((prev) => ({
                ...prev,
                claimBusy: patternId,
                failures: { ...prev.failures, [patternId]: "" },
            }))
            void claimer
                .trigger({ patternId })
                .then(() => Promise.all([read.mutate(), progress.mutate()]))
                .catch((error: unknown) => failed(patternId, error, "claims.failed"))
                .finally(() => patch({ claimBusy: undefined }))
        },
    }
}
