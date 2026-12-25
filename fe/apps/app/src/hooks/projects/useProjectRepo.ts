import { isGithubRepository, type RepoDialog } from "@starci-next/ui"
import { useLocale } from "next-intl"
import { useState } from "react"
import { useMutateUpdateProjectSwr } from "@/hooks/swr"
import { projectIssueOf } from "./projects.shared"

/** The repository of one project: the address being typed, the dialog that stands open and the commands that write it. */
export type ProjectRepo = {
    /** The repository address the learner typed, or undefined while they have not typed. */
    readonly repoDraft: string | undefined
    readonly setRepoDraft: (value: string) => void
    /** True when the address last sent was refused as not a GitHub repository; typing clears it. */
    readonly isRepoRefused: boolean
    /** Sends the address; true once the server took it, false when it was not sent or was refused. */
    readonly saveRepo: () => boolean | Promise<boolean>
    /** Removes the repository; the server removes its CI link with it. Rejects when that is refused. */
    readonly removeRepo: () => Promise<void>
    /** The dialog of the repository that stands open. */
    readonly repoDialog: RepoDialog
    /** Opens a dialog of the repository over the address that stands, or closes it. */
    readonly openRepoDialog: (dialog: RepoDialog) => void
    readonly isAttaching: boolean
}

/** What a write of the repository tells the page: that it begins, that it is written, and why it was refused. */
type ProjectRepoOn = {
    readonly begin: () => void
    readonly done: () => void
    readonly refuse: (error: unknown) => void
}

/** The repository commands of one project page, with their own write, so they never mark the save of the deployed address as running. */
export const useProjectRepo = (projectId: string, on: ProjectRepoOn): ProjectRepo => {
    const locale = useLocale()
    const attach = useMutateUpdateProjectSwr()
    const [repoDraft, setRepoDraft] = useState<string | undefined>(undefined)
    const [isRepoRefused, setIsRepoRefused] = useState(false)
    const [repoDialog, setRepoDialog] = useState<RepoDialog>(undefined)
    /** True once the server took the write; a refused address is said at its field, any other refusal is told by the page. */
    const write = (repoUrl: string): Promise<boolean> => {
        on.begin()
        return attach
            .trigger({
                projectId,
                name: null,
                topic: null,
                language: null,
                stack: null,
                repoUrl,
                deployedUrl: null,
                locale,
            })
            .then(
                () => {
                    on.done()
                    return true
                },
                (error: unknown) => {
                    if (repoUrl !== "" && projectIssueOf(error) === "invalid") setIsRepoRefused(true)
                    else on.refuse(error)
                    return false
                },
            )
    }
    return {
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
            return isTaken ? write(repoUrl) : false
        },
        removeRepo: async () => {
            if (!(await write(""))) throw new Error("repository removal refused")
            setRepoDraft(undefined)
        },
        repoDialog,
        openRepoDialog: (dialog) => {
            if (dialog === "edit") {
                setIsRepoRefused(false)
                setRepoDraft(undefined)
            }
            setRepoDialog(dialog)
        },
        isAttaching: attach.isMutating,
    }
}
