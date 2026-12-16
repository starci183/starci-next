"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { failureCodeOf, useExperienceListView, type ExperienceDrafts } from "@/hooks/experience"
import { useOrigin } from "@/hooks/profile"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import {
    useMutateClaimPracticeExperienceSwr,
    useMutateShowExperienceSwr,
    useMutateSubmitExperienceSwr,
    useQueryLearnerProgressSwr,
    useQueryMyExperienceSwr,
} from "@/hooks/swr"
import { APP_ROUTES } from "@/modules/routes"
import { EXPERIENCE_PLACEHOLDER, ExperienceListBase, type ExperienceListLabels } from "./component"

/** The refusal codes a learner's write is worded with; any other refusal reads as a failed send. */
const LEARNER_REFUSALS: ReadonlySet<string> = new Set([
    "CAREER_PREMIUM_REQUIRED",
    "CAREER_LINE_SLOT_CHANGED",
    "CAREER_RESUBMIT_UNCHANGED",
    "CAREER_STATE_CONFLICT",
    "CAREER_NOT_VERIFIED",
])

/** The fixed words of the page. */
const labelsOf = (t: ReturnType<typeof useTranslations>): ExperienceListLabels => ({
    title: t("pageTitle"),
    loading: t("loading"),
    crumbLabel: t("crumb.label"),
    crumbProfile: t("crumb.profile"),
    crumbHref: APP_ROUTES.profile,
    tabsLabel: t("tabsLabel"),
    sourcesLabel: t("sourcesLabel"),
    firstTitle: t("first.title"),
    firstText: t("first.text"),
    waysLabel: t("first.waysLabel"),
    emptyTabTitle: t("emptyTabTitle"),
    emptyTabText: t("emptyTabText"),
    showAll: t("showAll"),
    returnedNote: t("returnedNote"),
    sendHint: t("sendHint"),
    editVi: t("editVi"),
    editEn: t("editEn"),
    reopen: t("resend"),
    shown: t("shown"),
    hidden: t("hidden"),
    copyLink: t("copyLink"),
    copiedLink: t("copiedLink"),
    confirmTitle: t("confirm.title"),
    confirmText: t("confirm.text"),
    confirmAction: t("send"),
    confirmCancel: t("confirm.cancel"),
    claimsTitle: t("claims.title"),
    claimAction: t("claims.action"),
})

interface ExperienceUiState {
    readonly tab: string
    readonly source: string
    readonly drafts: ExperienceDrafts
    readonly editing: ReadonlySet<string>
    readonly busy: string | undefined
    readonly claimBusy: string | undefined
    readonly confirmId: string | undefined
    readonly copiedId: string | undefined
    readonly failures: Readonly<Record<string, string>>
}

const INITIAL_UI: ExperienceUiState = {
    tab: "all",
    source: "all",
    drafts: {},
    editing: new Set(),
    busy: undefined,
    claimBusy: undefined,
    confirmId: undefined,
    copiedId: undefined,
    failures: {},
}

const metaOf = (settledMeta: string | undefined, isLoading: boolean, loadingLabel: string): string | undefined => {
    if (settledMeta !== undefined) return settledMeta
    return isLoading ? loadingLabel : undefined
}

const viewStateOf = (ui: ExperienceUiState, origin: string) => ({
    drafts: ui.drafts,
    busy: ui.busy,
    failures: Object.fromEntries(Object.entries(ui.failures).filter(([, text]) => text !== "")),
    editing: ui.editing,
    copiedId: ui.copiedId,
    origin,
    confirmId: ui.confirmId,
    claimBusy: ui.claimBusy,
})

/** The learner's Experience: reads their items, sends one for review with an edited line, shows a verified one on the profile, claims a practice pattern. */
export const ExperienceList = () => {
    const t = useTranslations("app.experience")
    const locale = useLocale()
    const viewOf = useExperienceListView()
    const read = useQueryMyExperienceSwr(undefined, locale === "en" ? "en" : "vi")
    const progress = useQueryLearnerProgressSwr(locale)
    const submit = useMutateSubmitExperienceSwr()
    const show = useMutateShowExperienceSwr()
    const claimer = useMutateClaimPracticeExperienceSwr()
    const origin = useOrigin()
    const [ui, setUi] = useState<ExperienceUiState>(INITIAL_UI)
    const patch = (next: Partial<ExperienceUiState>): void => setUi((prev) => ({ ...prev, ...next }))
    const failed = (itemId: string, error: unknown): void => {
        const code = failureCodeOf(error)
        setUi((prev) => ({ ...prev, failures: { ...prev.failures, [itemId]: t(`failure.${LEARNER_REFUSALS.has(code) ? code : "other"}`) } }))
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
    const state = viewStateOf(ui, origin)
    const filters = { tab: ui.tab, source: ui.source }
    const settled = read.data === undefined ? undefined : viewOf(read.data, filters, progress.data?.practice ?? null, state)
    const tabs = settled === undefined || settled.ways !== undefined ? undefined : settled.tabs.map((each) => ({ id: each.id, label: each.label, count: each.count }))
    return (
        <ExperienceListBase
            props={{
                slot: mapSlot(slotOfSwr(read), (data) => viewOf(data, filters, progress.data?.practice ?? null, state)),
                meta: metaOf(settled?.meta, read.isLoading, t("loading")),
                tabs,
                confirmLine: settled?.confirmLine,
                placeholder: EXPERIENCE_PLACEHOLDER,
                slotLabels: useSlotLabels()(t("empty"), { title: t("errorTitle"), text: t("errorText") }),
                labels: labelsOf(t),
                tab: ui.tab,
                source: ui.source,
                isConfirmOpen: ui.confirmId !== undefined,
            }}
            on={{
                retry: () => void read.mutate(),
                selectTab: (tab) => patch({ tab }),
                selectSource: (source) => patch({ source }),
                editLine: (itemId, lineLocale, text) => {
                    const base = lineOf(itemId) ?? { vi: "", en: "" }
                    setUi((prev) => ({ ...prev, drafts: { ...prev.drafts, [itemId]: { vi: base.vi, en: base.en, [lineLocale]: text } } }))
                },
                startEdit: (itemId) => setUi((prev) => ({ ...prev, editing: new Set([...prev.editing, itemId]) })),
                askSend: (confirmId) => patch({ confirmId }),
                cancelSend: () => patch({ confirmId: undefined }),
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
                    patch({ claimBusy: patternId })
                    void claimer.trigger({ patternId }).then(() => Promise.all([read.mutate(), progress.mutate()])).catch((error: unknown) => failed(patternId, error)).finally(() => patch({ claimBusy: undefined }))
                },
            }}
        />
    )
}
