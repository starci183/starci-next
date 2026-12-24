import { isGithubRepository, type RepoDialog } from "@starci-next/ui"
import { useLocale } from "next-intl"
import { useState } from "react"
import { useMutateUpdateProjectSwr } from "@/hooks/swr"

/** The repository of one project: the address being typed, the dialog that stands open and the commands that write it. */
export type ProjectRepo = {
    /** The repository address the learner typed, or undefined while they have not typed. */
    readonly repoDraft: string | undefined
    readonly setRepoDraft: (value: string) => void
    /** True when the address last sent was refused as not a GitHub repository; typing clears it. */
    readonly isRepoRefused: boolean
    /** Sends the address; false when it is not a GitHub repository, so nothing was sent. */
    readonly saveRepo: () => boolean
    /** Removes the repository; the server removes its CI link with it. */
    readonly removeRepo: () => void
    /** The dialog of the repository that stands open. */
    readonly repoDialog: RepoDialog
    /** Opens a dialog of the repository over the address that stands, or closes it. */
    readonly openRepoDialog: (dialog: RepoDialog) => void
    readonly isAttaching: boolean
}

/** What a write of the repository tells the page: that it started, that it is written, and why it was refused. */
type ProjectRepoOn = {
    readonly start: () => void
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
    const write = (repoUrl: string): void => {
        on.start()
        attach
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
            .then(on.done)
            .catch(on.refuse)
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
            if (isTaken) write(repoUrl)
            return isTaken
        },
        removeRepo: () => {
            setRepoDraft(undefined)
            write("")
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
