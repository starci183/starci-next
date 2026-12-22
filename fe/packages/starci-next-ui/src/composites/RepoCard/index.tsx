import { useState } from "react"
import { FieldDialog } from "../FieldDialog"
import type { RepoCardProps } from "../ProjectAside/types"

/** The server takes an https address without a name or password in it; anything else is said at the field, before it is sent. */
const isRepoAddress = (text: string) => {
    if (!URL.canParse(text)) return false
    const url = new URL(text)
    return url.protocol === "https:" && url.username === "" && url.password === ""
}

/** The command that attaches the first repository of a project: the row's button opens one field whose button saves it. */
export const RepoCard = (props: RepoCardProps) => {
    const { labels, fields } = props
    const [isRefused, setIsRefused] = useState(false)
    const change = (text: string) => {
        setIsRefused(false)
        props.on.repo(text)
    }
    return (
        <FieldDialog
            id="project-repo"
            name="repoUrl"
            title={labels.attachRepo}
            description={labels.repoText}
            triggerLabel={labels.attachRepo}
            cancelLabel={labels.cancel}
            saveLabel={labels.saveRepo}
            fieldLabel={labels.repoField}
            placeholder={labels.repoPlaceholder}
            value={fields.repo}
            isSaving={props.busy.isAttaching}
            {...(fields.repo.trim() === "" ? { blockedReason: labels.saveRepoNeedsUrl } : {})}
            {...(isRefused ? { problem: labels.repoNotAddress } : {})}
            onValueChange={change}
            onCancel={() => change("")}
            onSave={() => {
                const isTaken = isRepoAddress(fields.repo.trim())
                setIsRefused(!isTaken)
                if (isTaken) props.on.saveRepo()
                return isTaken
            }}
        />
    )
}
