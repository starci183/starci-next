import { AlertDialog, Button, Cluster } from "@starci/grammar/common"
import { useState } from "react"
import { FieldDialog } from "../FieldDialog"
import type { RepoCardProps } from "../ProjectAside/types"

/** The https address of a repository on github.com: an owner, a name and nothing after them. */
const GITHUB_REPOSITORY =
    /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9._-]{1,100}\/?$/u

/** The server takes the address of a GitHub repository only; anything else is said at the field, before it is sent. */
export const isGithubRepository = (text: string): boolean =>
    URL.canParse(text) && GITHUB_REPOSITORY.test(new URL(text).toString())

/** The command that removes the attached repository; it asks first, since the CI link goes with it. */
const RepoRemove = (props: Pick<RepoCardProps, "labels" | "busy" | "on">) => {
    const { labels } = props
    const [isOpen, setIsOpen] = useState(false)
    return (
        <>
            <Button variant="border" isPending={props.busy.isAttaching} onPress={() => setIsOpen(true)}>
                {labels.removeRepo}
            </Button>
            <AlertDialog
                title={labels.removeRepoTitle}
                description={labels.removeRepoText}
                tone="negative"
                confirmLabel={labels.removeRepo}
                cancelLabel={labels.cancel}
                isOpen={isOpen}
                onOpenChange={setIsOpen}
                onConfirm={() => {
                    setIsOpen(false)
                    props.on.removeRepo()
                }}
                onCancel={() => setIsOpen(false)}
            />
        </>
    )
}

/** The editor of the repository of a project, attached first or changed later: the row's button opens one field whose button saves it. */
const RepoEditor = (props: RepoCardProps) => {
    const { labels, fields, view } = props
    const isAttached = view.repo !== ""
    const [isRefused, setIsRefused] = useState(false)
    const change = (text: string) => {
        setIsRefused(false)
        props.on.repo(text)
    }
    return (
        <FieldDialog
            id="project-repo"
            name="repoUrl"
            title={isAttached ? labels.changeRepo : labels.attachRepo}
            description={labels.repoText}
            triggerLabel={isAttached ? labels.change : labels.attachRepo}
            // Attaching the repository is the next step of a project without one, unless something is broken: its alert holds the filled button.
            triggerVariant={isAttached || view.broken !== undefined ? "border" : "primary"}
            cancelLabel={labels.cancel}
            saveLabel={isAttached ? labels.changeRepo : labels.saveRepo}
            fieldLabel={labels.repoField}
            placeholder={labels.repoPlaceholder}
            value={fields.repo}
            isSaving={props.busy.isAttaching}
            {...(fields.repo.trim() === "" ? { blockedReason: labels.saveRepoNeedsUrl } : {})}
            {...(isRefused ? { problem: labels.repoNotGithub } : {})}
            onValueChange={change}
            onOpen={() => change(view.repo)}
            onCancel={() => change(view.repo)}
            onSave={() => {
                const isTaken = isGithubRepository(fields.repo.trim())
                setIsRefused(!isTaken)
                if (isTaken) props.on.saveRepo()
                return isTaken
            }}
        />
    )
}

/** The commands of the repository row: attach or change it, and once attached remove it with its CI link. */
export const RepoCard = (props: RepoCardProps) =>
    props.view.repo === "" ? (
        <RepoEditor {...props} />
    ) : (
        <Cluster gap="inline" wrap align="center">
            <RepoEditor {...props} />
            <RepoRemove {...props} />
        </Cluster>
    )
