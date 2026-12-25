import { FieldDialog } from "../FieldDialog"
import type { DeployCardProps } from "../ProjectAside/types"

/** The editor of the deployed address: the row's change button opens one field whose button saves it. */
export const DeployCard = (props: DeployCardProps) => {
    const { labels, view } = props
    return (
        <FieldDialog
            id="project-deployed"
            name="deployed"
            title={labels.deployTitle}
            description={labels.deployText}
            triggerLabel={view.deployedUrl === "" ? labels.addAddress : labels.change}
            cancelLabel={labels.cancel}
            saveLabel={labels.saveDeployed}
            fieldLabel={labels.deployedLabel}
            fieldDescription={labels.deployedHint}
            value={props.fields.deployed}
            isSaving={props.busy.isSaving}
            {...(props.fields.deployedProblem === undefined ? {} : { problem: props.fields.deployedProblem })}
            onValueChange={props.on.deployed}
            onCancel={() => props.on.deployed(view.deployedUrl)}
            onSave={props.on.saveDeployed}
        />
    )
}
