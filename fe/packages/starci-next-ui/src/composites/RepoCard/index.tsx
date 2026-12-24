import { AlertDialog, Button, Cluster } from "@starci/grammar/common"
import { FieldDialog } from "../FieldDialog"
import type { RepoCardProps } from "../ProjectAside/types"

/** The https address of a repository on github.com: an owner, a name and nothing after them. */
const GITHUB_REPOSITORY =
    /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9._-]{1,100}\/?$/u

/** The server takes the address of a GitHub repository only; anything else is said at the field, before it is sent. */
export const isGithubRepository = (text: string): boolean =>
    URL.canParse(text) && GITHUB_REPOSITORY.test(new URL(text).toString())

/** The command that removes the attached repository; it asks first, since the CI link goes with it. */
const RepoRemove = ({ labels, busy, on }: Pick<RepoCardProps, "labels" | "busy" | "on">) => (
    <AlertDialog
        title={labels.removeRepoTitle}
        description={labels.removeRepoText}
        tone="negative"
        confirmLabel={labels.removeRepo}
        cancelLabel={labels.cancel}
        trigger={
            <Button variant="danger" isPending={busy.isAttaching}>
                {labels.removeRepo}
            </Button>
        }
        onConfirm={on.removeRepo}
    />
)

/** The editor of the repository of a project, attached first or changed later: the row's button opens one field whose button saves it. */
const RepoEditor = (props: RepoCardProps) => {
    const { labels, fields, view } = props
    const isAttached = view.repo !== ""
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
            // The save stays pressable: an empty or foreign address is said at the field when it is pressed.
            {...(fields.isRepoRefused
                ? { problem: fields.repo.trim() === "" ? labels.saveRepoNeedsUrl : labels.repoNotGithub }
                : {})}
            onValueChange={props.on.repo}
            onOpen={() => props.on.repo(view.repo)}
            onCancel={() => props.on.repo(view.repo)}
            onSave={props.on.saveRepo}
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
