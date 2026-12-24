"use client"

import { isGithubRepository } from "@starci-next/ui"
import { useLocale } from "next-intl"
import { useState } from "react"
import {
    useMutateRotateProjectCiSecretSwr,
    useMutateRunProjectProbesSwr,
    useMutateSyncProjectPracticeSwr,
    useMutateUpdateProjectSwr,
    type RunProjectProbesResult,
} from "@/hooks/swr"
import { projectIssueOf, type ProjectIssue } from "./projects.shared"

/** What the project page lets the learner do, and where each command stands. */
export type ProjectActions = {
    /** The deployed address the learner typed, or undefined while they have not typed. */
    readonly deployedDraft: string | undefined
    readonly setDeployedDraft: (value: string) => void
    readonly saveDeployed: () => void
    /** The repository address the learner typed, or undefined while they have not typed. */
    readonly repoDraft: string | undefined
    readonly setRepoDraft: (value: string) => void
    /** True when the address last sent was refused as not a GitHub repository; typing clears it. */
    readonly isRepoRefused: boolean
    /** Sends the address; false when it is not a GitHub repository, so nothing was sent. */
    readonly saveRepo: () => boolean
    /** Removes the repository; the server removes its CI link with it. */
    readonly removeRepo: () => void
    readonly runProbes: () => void
    readonly sync: () => void
    readonly rotate: () => void
    readonly isSaving: boolean
    readonly isAttaching: boolean
    readonly isProbing: boolean
    readonly isSyncing: boolean
    readonly isRotating: boolean
    readonly issue: ProjectIssue
    /** The probe run the last command answered, or undefined. */
    readonly probeRun: RunProjectProbesResult | undefined
    /** The new CI secret, shown once, or undefined. */
    readonly secret: string | undefined
}

/** The addresses a save writes; null keeps the one that stands. */
type AddressChange = { readonly repoUrl: string | null; readonly deployedUrl: string | null }

/** The commands of one project page, each reading the project again when it settles. */
export const useProjectActions = (projectId: string, onChanged: () => void): ProjectActions => {
    const locale = useLocale()
    const update = useMutateUpdateProjectSwr()
    // Its own instance, so attaching the repository never marks the save of the deployed address as running.
    const attach = useMutateUpdateProjectSwr()
    const probes = useMutateRunProjectProbesSwr()
    const sync = useMutateSyncProjectPracticeSwr()
    const rotate = useMutateRotateProjectCiSecretSwr()
    const [deployedDraft, setDeployedDraft] = useState<string | undefined>(undefined)
    const [repoDraft, setRepoDraft] = useState<string | undefined>(undefined)
    const [isRepoRefused, setIsRepoRefused] = useState(false)
    const [issue, setIssue] = useState<ProjectIssue>("none")
    const [probeRun, setProbeRun] = useState<RunProjectProbesResult | undefined>(undefined)
    const [secret, setSecret] = useState<string | undefined>(undefined)
    const settle = (error: unknown): void => {
        setIssue(projectIssueOf(error))
        onChanged()
    }
    const save = (write: typeof update, change: AddressChange): void => {
        setIssue("none")
        write
            .trigger({ projectId, name: null, topic: null, language: null, stack: null, ...change, locale })
            .then(onChanged)
            .catch(settle)
    }
    return {
        deployedDraft,
        setDeployedDraft,
        saveDeployed: () => save(update, { repoUrl: null, deployedUrl: deployedDraft ?? null }),
        repoDraft,
        setRepoDraft: (value) => {
            setIsRepoRefused(false)
            setRepoDraft(value)
        },
        isRepoRefused,
        saveRepo: () => {
            const repoUrl = repoDraft?.trim() ?? ""
            const isTaken = isGithubRepository(repoUrl)
            setIsRepoRefused(!isTaken)
            if (isTaken) save(attach, { repoUrl, deployedUrl: null })
            return isTaken
        },
        removeRepo: () => {
            setRepoDraft(undefined)
            save(attach, { repoUrl: "", deployedUrl: null })
        },
        runProbes: () => {
            setIssue("none")
            probes
                .trigger({ projectId })
                .then((run) => {
                    setProbeRun(run)
                    onChanged()
                })
                .catch(settle)
        },
        sync: () => {
            setIssue("none")
            sync.trigger({ projectId, locale }).then(onChanged).catch(settle)
        },
        rotate: () => {
            setIssue("none")
            rotate
                .trigger({ projectId, locale })
                .then((result) => setSecret(result.ciSecret))
                .catch(settle)
        },
        isSaving: update.isMutating,
        isAttaching: attach.isMutating,
        isProbing: probes.isMutating,
        isSyncing: sync.isMutating,
        isRotating: rotate.isMutating,
        issue,
        probeRun,
        secret,
    }
}
