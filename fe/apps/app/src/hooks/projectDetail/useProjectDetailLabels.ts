"use client"

import { useTranslations } from "next-intl"
import { APP_ROUTES } from "@/modules/routes"
import type { ProjectDetailLabels } from "@/modules/types"

/** The words of the dialog that attaches or changes a repository. */
const repoLabels = (t: ReturnType<typeof useTranslations<"app.projects">>) => ({
    attachRepo: t("detail.attachRepo"),
    changeRepo: t("detail.changeRepo"),
    repoText: t("detail.repoText"),
    repoField: t("new.repo"),
    repoPlaceholder: t("new.repoPlaceholder"),
    saveRepo: t("detail.saveRepo"),
    saveRepoNeedsUrl: t("detail.saveRepoNeedsUrl"),
    repoNotGithub: t("detail.repoNotGithub"),
    removeRepo: t("detail.removeRepo"),
    removeRepoTitle: t("detail.removeRepoTitle"),
    removeRepoText: t("detail.removeRepoText"),
})

/** The words of the CI secret: the question before it is rotated, and the new secret shown once with its copy. */
const secretLabels = (t: ReturnType<typeof useTranslations<"app.projects">>) => ({
    rotateTitle: t("detail.rotateTitle"),
    rotateText: t("detail.rotateText"),
    rotateConfirm: t("detail.rotateConfirm"),
    newSecret: t("detail.newSecret"),
    copy: t("new.copy"),
    copied: t("new.copied"),
    copyFailed: t("new.copyFailed"),
    newSecretNotice: t("detail.newSecretNotice"),
})

/** The fixed words of the project page, from the catalogue of the active language. */
export const useProjectDetailLabels = (): ProjectDetailLabels => {
    const t = useTranslations("app.projects")
    return {
        pageTitle: t("pageTitle"),
        pageHref: APP_ROUTES.projects,
        breadcrumbs: t("detail.breadcrumbs"),
        experienceHref: APP_ROUTES.experience,
        devicesHref: APP_ROUTES.devices,
        notFound: t("detail.notFound"),
        notFoundText: t("detail.notFoundText"),
        back: t("detail.back"),
        noRepo: t("detail.noRepo"),
        milestones: t("detail.milestones"),
        emptyMilestones: t("detail.milestonesEmpty"),
        runsTitle: t("detail.runsTitle"),
        colKind: t("detail.colKind"),
        colDetail: t("detail.colDetail"),
        colResult: t("detail.colResult"),
        colAt: t("detail.colAt"),
        runsEmpty: t("detail.runsEmpty"),
        expTitle: t("detail.expTitle"),
        expLink: t("detail.expLink"),
        expEmpty: t("detail.expEmpty"),
        probesTitle: t("detail.probesTitle"),
        deployTitle: t("detail.deployTitle"),
        deployText: t("detail.probeText"),
        deployedLabel: t("detail.deployedLabel"),
        deployedHint: t("new.deployedHint"),
        saveDeployed: t("detail.saveDeployed"),
        runProbes: t("detail.runProbes"),
        runProbesNeedsUrl: t("detail.runProbesNeedsUrl"),
        runningProbes: t("detail.runningProbes"),
        sync: t("detail.sync"),
        syncing: t("detail.syncing"),
        asideRepo: t("detail.asideRepo"),
        asideCi: t("detail.asideCi"),
        ciNote: t("detail.ciAttestNote"),
        deviceTitle: t("detail.deviceTitle"),
        deviceBadge: t("detail.deviceBadge"),
        deviceNote: t("detail.deviceNote"),
        deviceConnect: t("detail.deviceConnect"),
        secretTitle: t("detail.secretAside"),
        secretText: t("detail.secretText"),
        rotate: t("detail.rotate"),
        rotating: t("detail.rotating"),
        layoutTitle: t("detail.layoutAside"),
        layoutTree: t("detail.layoutTree"),
        layoutTests: t("detail.layoutTests"),
        layoutTestsText: t("detail.layoutTestsText"),
        layoutFlow: t("detail.layoutFlow"),
        repoLinked: t("detail.repoLinked"),
        connectTitle: t("detail.connectTitle"),
        connectNote: t("detail.connectNote"),
        connectFlow: ["push", "actions", "starci", "proved"].map((key) => ({
            title: t(`detail.connectFlow.${key}.title`),
            note: t(`detail.connectFlow.${key}.note`),
        })),
        connectSteps: ["repo", "audience", "secret", "run"].map((key) => t(`detail.connectSteps.${key}`)),
        change: t("detail.change"),
        addAddress: t("detail.addAddress"),
        ...repoLabels(t),
        ...secretLabels(t),
        cancel: t("new.cancel"),
        notSaved: t("detail.notSaved"),
        probeRowTitle: t("detail.probeRowTitle"),
        proofTitle: t("detail.proofTitle"),
        factsTitle: t("detail.factsTitle"),
        openMilestone: t("detail.openMilestone"),
        flowTitle: t("detail.flowTitle"),
        flowSummary: t("detail.flowSummary"),
        layoutSummary: t("detail.layoutSummary"),
        detailsLabel: t("detail.detailsLabel"),
    }
}
