"use client"

import type { PageHeaderContent } from "@starci/grammar/common"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { pageFailureOf } from "@/hooks/harnessPage"
import { harnessHeaderOf, useHarnessCommonLabels, type HarnessCommonLabels } from "@/hooks/harness"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useMutateBindHarnessBuildSwr, useQueryHarnessBuildSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { HARNESS_ROUTES } from "@/modules/routes"
import type { DataSlot, SlotLabels, HarnessPageFailure } from "@/modules/types"
import { buildViewOf, HARNESS_BUILD_PLACEHOLDER, type HarnessBuildScreenView } from "./harnessBuild.shared"

/** The words of the build page. */
export type HarnessBuildLabels = {
    readonly stagesTitle: string
    readonly pullLabel: string
    readonly pullDescription: string
    readonly casesTitle: string
    readonly caseColumn: string
    readonly outcomeColumn: string
    readonly detailColumn: string
    readonly onlyOpenLabel: string
    readonly onlyOpenDescription: string
    readonly casesEmpty: string
    readonly logTitle: string
    readonly stepsTitle: string
    readonly moreStepsLabel: (n: number) => string
    readonly lockedTitle: string
    readonly lockedText: string
    readonly keysLabel: string
    readonly repoTitle: string
    readonly repoText: string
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
    detailColumn: t("detailColumn"),
    onlyOpenLabel: t("onlyOpenLabel"),
    onlyOpenDescription: t("onlyOpenDescription"),
    casesEmpty: t("casesEmpty"),
    logTitle: t("logTitle"),
    stepsTitle: t("stepsTitle"),
    moreStepsLabel: (n) => t("moreSteps", { n }),
    lockedTitle: t("lockedTitle"),
    lockedText: t("lockedText"),
    keysLabel: t("keysLabel"),
    repoTitle: t("repoTitle"),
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
 * the learner's machine sends over the relay show up live), words the stages and the stage on screen, and holds the "only open
 * cases" switch.
 */
export const useHarnessBuildScreen = (route: BuildRoute): HarnessBuildScreen => {
    const locale = useLocale()
    const t = useTranslations("app.harness.build")
    const format = useFormatter()
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const read = useQueryHarnessBuildSwr(route.buildId, locale)
    const [isOnlyOpen, setIsOnlyOpen] = useState(false)
    const [repository, setRepository] = useState("")
    const [bindProblem, setBindProblem] = useState<"missing" | "failed" | undefined>(undefined)
    const [isRepositoryOpen, setIsRepositoryOpen] = useState(false)
    const binder = useMutateBindHarnessBuildSwr()
    useDocumentTitle(read.data?.title)
    const words = {
        common,
        count: (passed: number, total: number): string => t("count", { passed, total }),
        position: (n: number, total: number): string => t("position", { n, total }),
        when: (iso: string): string => t("ranAt", { when: format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) }),
    }
    const stages = read.data === undefined ? [] : read.data.stages
    const passed = stages.reduce((sum, stage) => sum + stage.passed, 0)
    const total = stages.reduce((sum, stage) => sum + stage.total, 0)
    const slot = mapSlot(slotOfSwr(read), (build) => buildViewOf(build, route.stage, words))
    const labelsForSlot = slotLabels(t("missing"), { title: t("errorTitle"), text: t("errorText") })
    const pageNotice = pageFailureOf(slot, labelsForSlot, () => void read.mutate(), { label: t("backToBuilds"), href: HARNESS_ROUTES.build })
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
            repository,
            isBinding: binder.isMutating,
            bindProblem,
            isRepositoryOpen,
        },
        on: {
            retry: () => void read.mutate(),
            setOnlyOpen: setIsOnlyOpen,
            openRepository: (isOpen) => {
                setBindProblem(undefined)
                setIsRepositoryOpen(isOpen)
            },
            changeRepository: (value) => {
                setRepository(value)
                setBindProblem(undefined)
            },
            bind: () => {
                // The button stays pressable: an empty field is said at the field when it is pressed.
                if (repository.trim() === "") {
                    setBindProblem("missing")
                    return
                }
                setBindProblem(undefined)
                binder
                    .trigger({ buildId: route.buildId, repository: repository.trim() })
                    .then(() => {
                        setIsRepositoryOpen(false)
                        return read.mutate()
                    })
                    .catch(() => setBindProblem("failed"))
            },
        },
    }
}
