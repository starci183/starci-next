import { Button, Dialog, Input, Section } from "@starci/grammar/common"

/** What the repository row draws from: its words, and the command that opens the binding while there is none. */
type HarnessRepositorySettingProps = {
    readonly title: string
    readonly description: string
    readonly isLoading: boolean
    readonly bindLabel: string
    /** Absent once a repository is bound. */
    readonly onBind: (() => void) | undefined
}

/** The words of the binding dialog. */
type HarnessRepositoryLabels = {
    readonly repoTitle: string
    readonly repoText: string
    readonly repoField: string
    readonly repoPlaceholder: string
    readonly repoBind: string
    readonly repoCancel: string
    readonly closeLabel: string
}

/** What the binding dialog draws from. */
type HarnessRepositoryDialogProps = {
    readonly labels: HarnessRepositoryLabels
    readonly repository: string
    readonly isOpen: boolean
    readonly isBinding: boolean
    /** What is wrong with the repository that was sent, said under the field. */
    readonly problem: string | undefined
    readonly onOpenChange: (isOpen: boolean) => void
    readonly onRepositoryChange: (repository: string) => void
    readonly onBind: () => void
}

/** The repository of the proof as one setting: its value in words, and the command that opens the binding while there is none. */
export const HarnessRepositorySetting = (props: HarnessRepositorySettingProps) => (
    <Section
        kind="list"
        layout="settings"
        ariaLabel={props.title}
        isLoading={props.isLoading}
        empty={null}
        items={[
            {
                id: "repository",
                title: props.title,
                description: props.description,
                ...(props.onBind === undefined ? {} : { action: { label: props.bindLabel, press: props.onBind } }),
            },
        ]}
    />
)

/** The dialog that binds a GitHub repository to the build. */
export const HarnessRepositoryDialog = (props: HarnessRepositoryDialogProps) => (
    <Dialog
        isOpen={props.isOpen}
        onOpenChange={props.onOpenChange}
        title={props.labels.repoTitle}
        description={props.labels.repoText}
        closeLabel={props.labels.closeLabel}
        size="sm"
        footer={
            <>
                <Button variant="border" onPress={() => props.onOpenChange(false)}>
                    {props.labels.repoCancel}
                </Button>
                <Button
                    variant="primary"
                    isPending={props.isBinding}
                    isDisabled={props.repository.trim() === ""}
                    onPress={props.onBind}
                >
                    {props.labels.repoBind}
                </Button>
            </>
        }
    >
        <Input
            id="harness-repository"
            name="repository"
            label={props.labels.repoField}
            placeholder={props.labels.repoPlaceholder}
            value={props.repository}
            onValueChange={props.onRepositoryChange}
            isInvalid={props.problem !== undefined}
            errorMessage={props.problem}
        />
    </Dialog>
)
