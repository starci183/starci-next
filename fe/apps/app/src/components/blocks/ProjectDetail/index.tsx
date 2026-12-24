"use client"

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { useSession } from "@/hooks/auth"
import { projectDetailViewOf, projectMachineOf, useProjectDetailLabels } from "@/hooks/projectDetail"
import { isProjectMissing, useProjectActions, type ProjectIssue } from "@/hooks/projects"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryProjectSwr, useQueryRelayDevicesSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { PROJECT_DETAIL_PLACEHOLDER } from "@/modules/types"
import { ProjectDetailBase } from "./component"

type Translate = ReturnType<typeof useTranslations>

/** The words of the refusal of the last command; empty for none. */
const issueWordsOf = (t: Translate, issue: ProjectIssue): string => {
    switch (issue) {
        case "none":
            return ""
        case "targetRefused":
            return t("detail.error.targetRefused")
        case "deployedMissing":
            return t("detail.error.deployedMissing")
        case "rateLimited":
            return t("detail.error.rateLimited")
        case "invalid":
            return t("new.error.invalid")
        case "premiumRequired":
        case "excerptCredential":
        case "limit":
        case "notReady":
        case "invalidLocation":
        case "invalidExplanation":
        case "invalidEndpoint":
        case "coach":
        case "other":
            return t("detail.error.other")
    }
}

/** What the route hands the project block: the segment of the address. */
type ProjectDetailProps = { readonly projectId: string }

/** The connected project screen: reads the project and its proof, and runs the commands of practice, proof and the CI secret. */
export const ProjectDetail = (props: ProjectDetailProps) => {
    const t = useTranslations("app.projects")
    const locale = useLocale()
    const read = useQueryProjectSwr({ projectId: props.projectId, locale })
    const format = useFormatter()
    const devices = useQueryRelayDevicesSwr(useSession().status === "signed-in").data
    const labels = useProjectDetailLabels()
    const actions = useProjectActions(props.projectId, () => void read.mutate())
    useDocumentTitle(read.data === undefined ? undefined : `${read.data.name} · ${t("pageTitle")}`)
    return (
        <ProjectDetailBase
            props={{
                slot: mapSlot(slotOfSwr(read), (project) => projectDetailViewOf(t, project)),
                placeholder: PROJECT_DETAIL_PLACEHOLDER,
                slotLabels: useSlotLabels()(t("empty")),
                isNotFound: isProjectMissing(read.error),
                machine: devices === undefined ? undefined : projectMachineOf(t, format, devices),
                fields: {
                    deployed: actions.deployedDraft ?? read.data?.deployedUrl ?? "",
                    repo: actions.repoDraft ?? read.data?.repoUrl ?? "",
                    isRepoRefused: actions.isRepoRefused,
                    repoDialog: actions.repoDialog,
                    secret: actions.secret,
                    issueWords: issueWordsOf(t, actions.issue),
                    locale,
                },
                busy: {
                    isSaving: actions.isSaving,
                    isAttaching: actions.isAttaching,
                    isProbing: actions.isProbing,
                    isSyncing: actions.isSyncing,
                    isRotating: actions.isRotating,
                },
                labels,
            }}
            on={{
                retry: () => void read.mutate(),
                deployed: actions.setDeployedDraft,
                saveDeployed: actions.saveDeployed,
                repo: actions.setRepoDraft,
                saveRepo: actions.saveRepo,
                removeRepo: actions.removeRepo,
                openRepoDialog: actions.openRepoDialog,
                runProbes: actions.runProbes,
                sync: actions.sync,
                rotate: actions.rotate,
            }}
        />
    )
}
