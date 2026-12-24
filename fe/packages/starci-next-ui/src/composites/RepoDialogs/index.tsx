import { AlertDialog } from "@starci/grammar/common"
import { FieldDialog } from "../FieldDialog"
import type { RepoDialogsProps } from "../ProjectAside/types"

/** The https address of a repository on github.com: an owner, a name and nothing after them. */
const GITHUB_REPOSITORY =
    /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9._-]{1,100}\/?$/u

/** The server takes the address of a GitHub repository only; anything else is said at the field, before it is sent. */
export const isGithubRepository = (text: string): boolean =>
    URL.canParse(text) && GITHUB_REPOSITORY.test(new URL(text).toString())

/** The two dialogs of the repository of a project: the editor that attaches it first or changes it later, and the question before it is removed, since the CI link goes with it. The page's commands open them. */
export const RepoDialogs = (props: RepoDialogsProps) => {
    const { labels, fields, view, on } = props
    const isAttached = view.repo !== ""
    return (
        <>
            <FieldDialog
                id="project-repo"
                name="repoUrl"
                title={isAttached ? labels.changeRepo : labels.attachRepo}
                description={labels.repoText}
                open={{
                    isOpen: fields.repoDialog === "edit",
                    onOpenChange: (isOpen) => on.openRepoDialog(isOpen ? "edit" : undefined),
                }}
                cancelLabel={labels.cancel}
                saveLabel={isAttached ? labels.changeRepo : labels.saveRepo}
                fieldLabel={labels.repoField}
                placeholder={labels.repoPlaceholder}
                value={fields.repo}
                isSaving={props.busy.isAttaching}
                // The save stays pressable: an empty or foreign address is said at the field when it is pressed.
                {...(fields.isRepoRefused
                    ? { problem: fields.repo.trim() === "" ? labels.saveRepoNeedsUrl : labels.repoNotGithub }
                    : {})}
                onValueChange={on.repo}
                onCancel={() => on.repo(view.repo)}
                onSave={on.saveRepo}
            />
            <AlertDialog
                isOpen={fields.repoDialog === "remove"}
                onOpenChange={(isOpen) => on.openRepoDialog(isOpen ? "remove" : undefined)}
                title={labels.removeRepoTitle}
                description={labels.removeRepoText}
                tone="negative"
                confirmLabel={labels.removeRepo}
                cancelLabel={labels.cancel}
                onConfirm={on.removeRepo}
            />
        </>
    )
}
