"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import {
    useMutateRotateProjectCiSecretSwr,
    useMutateRunProjectProbesSwr,
    useMutateSyncProjectPracticeSwr,
    useMutateUpdateProjectSwr,
    type RunProjectProbesResult,
} from "@/hooks/swr"
import { useRefusalToast } from "@/modules/toast"
import { projectIssueOf, type ProjectIssue } from "./projects.shared"
import { useProjectRepo, type ProjectRepo } from "./useProjectRepo"

/** What the project page lets the learner do, and where each command stands. */
export type ProjectActions = ProjectRepo & {
    /** The deployed address the learner typed, or undefined while they have not typed. */
    readonly deployedDraft: string | undefined
    readonly setDeployedDraft: (value: string) => void
    /** Why the server refused the deployed address last sent; typing clears it. */
    readonly deployedProblem: string | undefined
    /** Sends the address; true once the server took it. */
    readonly saveDeployed: () => Promise<boolean>
    readonly runProbes: () => void
    readonly sync: () => void
    /** Rejects when the rotation is refused. */
    readonly rotate: () => Promise<void>
    readonly isSaving: boolean
    readonly isProbing: boolean
    readonly isSyncing: boolean
    readonly isRotating: boolean
    /** The probe run the last command answered, or undefined. */
    readonly probeRun: RunProjectProbesResult | undefined
    /** The new CI secret, answered once, or undefined. */
    readonly secret: string | undefined
}

/** The words of a refused command of a project. */
const refusalKeyOf = (issue: ProjectIssue) => {
    switch (issue) {
        case "targetRefused":
            return "detail.error.targetRefused"
        case "deployedMissing":
            return "detail.error.deployedMissing"
        case "rateLimited":
            return "detail.error.rateLimited"
        case "invalid":
            return "new.error.invalid"
        case "none":
        case "premiumRequired":
        case "excerptCredential":
        case "limit":
        case "notReady":
        case "invalidLocation":
        case "invalidExplanation":
        case "invalidEndpoint":
        case "coach":
        case "other":
            return "detail.error.other"
    }
}

/** Tells a refused command by a toast and reads the project again. */
const useSettleRefusal = (onChanged: () => void) => {
    const t = useTranslations("app.projects")
    const { refuse, closeLast } = useRefusalToast()
    const settle = (error: unknown): void => {
        const issue = projectIssueOf(error)
        refuse({ title: t(refusalKeyOf(issue)), ...(issue === "rateLimited" ? { tone: "cautionary" as const } : {}) })
        onChanged()
    }
    return { settle, closeLast }
}

/** The commands of one project page, each reading the project again when it settles; a refused one is told by a toast, a refused deployed address at its field. */
export const useProjectActions = (projectId: string, onChanged: () => void): ProjectActions => {
    const locale = useLocale()
    const t = useTranslations("app.projects")
    const { settle, closeLast } = useSettleRefusal(onChanged)
    const update = useMutateUpdateProjectSwr()
    const probes = useMutateRunProjectProbesSwr()
    const sync = useMutateSyncProjectPracticeSwr()
    const rotate = useMutateRotateProjectCiSecretSwr()
    const [deployedDraft, setDeployedDraft] = useState<string | undefined>(undefined)
    const [deployedProblem, setDeployedProblem] = useState<string | undefined>(undefined)
    const [probeRun, setProbeRun] = useState<RunProjectProbesResult | undefined>(undefined)
    const [secret, setSecret] = useState<string | undefined>(undefined)
    const repo = useProjectRepo(projectId, { begin: closeLast, done: onChanged, refuse: settle })
    return {
        deployedDraft,
        setDeployedDraft: (value) => {
            setDeployedProblem(undefined)
            setDeployedDraft(value)
        },
        deployedProblem,
        saveDeployed: async () => {
            setDeployedProblem(undefined)
            closeLast()
            try {
                await update.trigger({
                    projectId,
                    name: null,
                    topic: null,
                    language: null,
                    stack: null,
                    repoUrl: null,
                    deployedUrl: deployedDraft ?? null,
                    locale,
                })
            } catch (error: unknown) {
                const issue = projectIssueOf(error)
                // the address is all that was sent, so these two are about it
                if (issue === "targetRefused" || issue === "invalid") setDeployedProblem(t(refusalKeyOf(issue)))
                else settle(error)
                return false
            }
            onChanged()
            return true
        },
        ...repo,
        runProbes: () => {
            closeLast()
            probes
                .trigger({ projectId })
                .then((run) => {
                    setProbeRun(run)
                    onChanged()
                })
                .catch(settle)
        },
        sync: () => {
            closeLast()
            sync.trigger({ projectId, locale }).then(onChanged).catch(settle)
        },
        rotate: async () => {
            closeLast()
            try {
                setSecret((await rotate.trigger({ projectId, locale })).ciSecret)
            } catch (error: unknown) {
                settle(error)
                throw error
            }
        },
        isSaving: update.isMutating,
        isProbing: probes.isMutating,
        isSyncing: sync.isMutating,
        isRotating: rotate.isMutating,
        probeRun,
        secret,
    }
}
