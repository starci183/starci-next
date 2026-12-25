"use client"

import type { PageHeaderContent } from "@starci/grammar/common"
import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { useMoment } from "@/hooks/day"
import { pageFailureOf } from "@/hooks/harnessPage"
import { harnessHeaderOf, useHarnessCommonLabels, type HarnessCommonLabels } from "@/hooks/harness"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessBuildSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { HARNESS_ROUTES } from "@/modules/routes"
import type { DataSlot, SlotLabels, HarnessPageFailure } from "@/modules/types"
import { buildViewOf, HARNESS_BUILD_PLACEHOLDER, type HarnessBuildScreenView } from "./harnessBuild.shared"
import { useRepositoryBinding } from "./useRepositoryBinding"

/** The words of the build page. */
export type HarnessBuildLabels = {
    readonly stagesTitle: string
    readonly pullLabel: string
    readonly pullDescription: string
    readonly casesTitle: string
    readonly caseColumn: string
    readonly outcomeColumn: string
    readonly whyTitle: string
    readonly filterLabel: string
    readonly filterAll: string
    readonly filterOpen: string
    readonly casesEmpty: string
    readonly casesAllGreen: string
    readonly showAllCases: string
    readonly logTitle: string
    readonly stepsTitle: string
    readonly moreStepsLabel: (n: number) => string
    readonly lockedTitle: string
    readonly lockedText: string
    readonly keysLabel: string
    readonly repoTitle: string
    readonly repoText: string
    readonly repoBoundTitle: string
    readonly repoBound: string
    readonly repoUnbound: string
    readonly repoField: string
    readonly repoPlaceholder: string
    readonly repoBind: string
    readonly repoFailed: string
    readonly repoMissing: string
    readonly repoAudienceLabel: string
    readonly repoAudienceDescription: string
    readonly repoCancel: string
    readonly closeLabel: string
    readonly stepPosition: (n: number, total: number) => string
}

type HarnessBuildScreenOn = {
    readonly retry: () => void
    readonly setOnlyOpen: (isOnlyOpen: boolean) => void
    readonly changeRepository: (repository: string) => void
    readonly bind: () => void
    readonly openRepository: (isOpen: boolean) => void
}

type HarnessBuildScreenProps = {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<HarnessBuildScreenView>
    readonly placeholder: HarnessBuildScreenView
    readonly slotLabels: SlotLabels
    /** The way back to the list, set only when the read failed; empty otherwise. */
    readonly backLabel: string
    readonly backHref: string
    readonly pageNotice: HarnessPageFailure | undefined
    readonly labels: HarnessBuildLabels
    readonly common: HarnessCommonLabels
    readonly isOnlyOpen: boolean
    readonly repository: string
    readonly isBinding: boolean
    readonly bindProblem: "missing" | "failed" | undefined
    readonly isRepositoryOpen: boolean
}

/** The build page: the stages with their e2e status, the stage on screen and its step guide. */
export type HarnessBuildScreen = {
    readonly props: HarnessBuildScreenProps
    readonly on: HarnessBuildScreenOn
}

/** What the route hands the build page: the build in the address and the raw `stage` query. */
type BuildRoute = { readonly buildId: string; readonly stage: string | undefined }

const buildLabelsOf = (t: ReturnType<typeof useTranslations<"app.harness.build">>): HarnessBuildLabels => ({
    stagesTitle: t("stagesTitle"),
    pullLabel: t("pullLabel"),
    pullDescription: t("pullDescription"),
    casesTitle: t("casesTitle"),
    caseColumn: t("caseColumn"),
    outcomeColumn: t("outcomeColumn"),
    whyTitle: t("whyTitle"),
    filterLabel: t("filterLabel"),
    filterAll: t("filterAll"),
    filterOpen: t("filterOpen"),
    casesEmpty: t("casesEmpty"),
    casesAllGreen: t("casesAllGreen"),
    showAllCases: t("showAllCases"),
    logTitle: t("logTitle"),
    stepsTitle: t("stepsTitle"),
    moreStepsLabel: (n) => t("moreSteps", { n }),
    lockedTitle: t("lockedTitle"),
    lockedText: t("lockedText"),
    keysLabel: t("keysLabel"),
    repoTitle: t("repoTitle"),
    repoBoundTitle: t("repoBoundTitle"),
    repoText: t("repoText"),
    repoBound: t("repoBound"),
    repoUnbound: t("repoUnbound"),
    repoField: t("repoField"),
    repoPlaceholder: t("repoPlaceholder"),
    repoBind: t("repoBind"),
    repoFailed: t("repoFailed"),
    repoMissing: t("repoMissing"),
    repoAudienceLabel: t("repoAudienceLabel"),
    repoAudienceDescription: t("repoAudienceDescription"),
    repoCancel: t("repoCancel"),
    closeLabel: t("closeLabel"),
    stepPosition: (n, total) => t("stepPosition", { n, total }),
})

/**
 * The connected build page: reads the build (again every two seconds while a stage is running, else every ten, so the e2e results
 * the learner's machine sends over the relay show up live), words the stages and the stage on screen, and holds the case
 * filter.
 */
export const useHarnessBuildScreen = (route: BuildRoute): HarnessBuildScreen => {
    const locale = useLocale()
    const t = useTranslations("app.harness.build")
    const moment = useMoment()
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const read = useQueryHarnessBuildSwr(route.buildId, locale)
    const [isOnlyOpen, setIsOnlyOpen] = useState(false)
    const binding = useRepositoryBinding(route.buildId, () => read.mutate())
    useDocumentTitle(read.data?.title)
    const words = {
        common,
        count: (passed: number, total: number): string => t("count", { passed, total }),
        locked: t("stageLocked"),
        position: (n: number, total: number): string => t("position", { n, total }),
        when: (iso: string): string => t("ranAt", { when: moment(iso) }),
    }
    const stages = read.data === undefined ? [] : read.data.stages
    const passed = stages.reduce((sum, stage) => sum + stage.passed, 0)
    const total = stages.reduce((sum, stage) => sum + stage.total, 0)
    const slot = mapSlot(slotOfSwr(read), (build) => buildViewOf(build, route.stage, words))
    const labelsForSlot = slotLabels(t("missing"), { title: t("errorTitle"), text: t("errorText") })
    const pageNotice = pageFailureOf(slot, labelsForSlot, () => void read.mutate(), {
        label: t("backToBuilds"),
        href: HARNESS_ROUTES.build,
    })
    return {
        props: {
            header: harnessHeaderOf(common, {
                active: "build",
                title: read.data?.title ?? t("title"),
                ...(read.data === undefined
                    ? {}
                    : { description: read.data.summary, meta: t("e2e", { passed, total }) }),
                trail: read.data === undefined ? [] : [[common.tabs.build, HARNESS_ROUTES.build]],
            }),
            backLabel: "isError" in slotOfSwr(read) ? t("backToBuilds") : "",
            backHref: HARNESS_ROUTES.build,
            slot,
            placeholder: HARNESS_BUILD_PLACEHOLDER,
            slotLabels: labelsForSlot,
            pageNotice,
            labels: buildLabelsOf(t),
            common,
            isOnlyOpen,
            repository: binding.repository,
            isBinding: binding.isBinding,
            bindProblem: binding.bindProblem,
            isRepositoryOpen: binding.isRepositoryOpen,
        },
        on: {
            retry: () => void read.mutate(),
            setOnlyOpen: setIsOnlyOpen,
            openRepository: binding.openRepository,
            changeRepository: binding.changeRepository,
            bind: binding.bind,
        },
    }
}
