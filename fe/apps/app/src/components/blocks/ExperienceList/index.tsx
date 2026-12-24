"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { useExperienceListView, useExperienceWords } from "@/hooks/experience"
import {
    EXPERIENCE_PLACEHOLDER,
    experienceTabsOf,
    INITIAL_EXPERIENCE_UI,
    useExperienceListActions,
    type ExperienceUiState,
} from "@/hooks/experienceList"
import { useOrigin } from "@/hooks/profile"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryLearnerProgressSwr, useQueryMyExperienceSwr } from "@/hooks/swr"
import { APP_ROUTES } from "@/modules/routes"
import { ExperienceListBase, type ExperienceListLabels } from "./component"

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
    clearFilters: t("clearFilters"),
    waitingTitle: t("waitingTitle"),
    itemsTitle: t("itemsTitle"),
    editorTitle: t("editorTitle"),
    editorClose: t("editorClose"),
    returnedNote: t("returnedNote"),
    sendHint: t("sendHint"),
    editVi: t("editVi"),
    editEn: t("editEn"),
    reopen: t("resend"),
    shown: t("shown"),
    shownHint: t("shownHint"),
    codeLabel: t("verify.code"),
    copyLink: t("copyLink"),
    copiedLink: t("copiedLink"),
    confirmTitle: t("confirm.title"),
    confirmText: t("confirm.text"),
    confirmAction: t("send"),
    confirmCancel: t("confirm.cancel"),
    claimAction: t("claims.action"),
    claimRetry: t("claims.retry"),
})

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
    const words = useExperienceWords()
    const read = useQueryMyExperienceSwr(undefined, locale === "en" ? "en" : "vi")
    const progress = useQueryLearnerProgressSwr(locale)
    const origin = useOrigin()
    const [ui, setUi] = useState<ExperienceUiState>(INITIAL_EXPERIENCE_UI)
    const on = useExperienceListActions({ t, read, progress, ui, setUi })
    const state = viewStateOf(ui, origin)
    const filters = { tab: ui.tab, source: ui.source }
    const settled =
        read.data === undefined ? undefined : viewOf(read.data, filters, progress.data?.practice ?? null, state)
    const tabs = experienceTabsOf(settled, read.isLoading, t("tabAll"), words.state)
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
                editorId: ui.editorId,
            }}
            on={on}
        />
    )
}
