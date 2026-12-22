import { Button, Dialog, Input, Section } from "@starci/grammar/common"
import type { HarnessBuildBaseProps, HarnessBuildScreenView } from "@/modules/types"

/** What the repository row draws from. */
interface RepoSettingProps {
    readonly view: HarnessBuildScreenView
    readonly isLoading: boolean
    readonly screen: HarnessBuildBaseProps
}

/** What the binding dialog draws from. */
interface RepoDialogProps {
    readonly screen: HarnessBuildBaseProps
}

/** The repository of the proof as one setting: its value in words, and the command that opens the binding while there is none. */
export const RepoSetting = (props: RepoSettingProps) => {
    const { labels } = props.screen.props
    const { repository } = props.view
    return (
        <Section
            kind="list"
            layout="settings"
            ariaLabel={labels.repoTitle}
            isLoading={props.isLoading}
            empty={null}
            items={[
                {
                    id: "repository",
                    title: labels.repoTitle,
                    description: repository.isBound
                        ? `${labels.repoBound} · ${repository.name}`
                        : labels.repoUnbound,
                    ...(repository.isBound
                        ? {}
                        : { action: { label: labels.repoBind, press: () => props.screen.on.openRepository(true) } }),
                },
            ]}
        />
    )
}

/** The dialog that binds a GitHub repository to the build. */
export const RepoDialog = (props: RepoDialogProps) => {
    const { labels, repository, isBinding, isBindFailed, isRepositoryOpen } = props.screen.props
    const { on } = props.screen
    return (
        <Dialog
            isOpen={isRepositoryOpen}
            onOpenChange={on.openRepository}
            title={labels.repoTitle}
            description={labels.repoText}
            closeLabel={labels.closeLabel}
            size="sm"
            footer={
                <>
                    <Button variant="border" onPress={() => on.openRepository(false)}>
                        {labels.repoCancel}
                    </Button>
                    <Button variant="primary" isPending={isBinding} isDisabled={repository.trim() === ""} onPress={on.bind}>
                        {labels.repoBind}
                    </Button>
                </>
            }
        >
            <Input
                id="harness-repository"
                name="repository"
                label={labels.repoField}
                placeholder={labels.repoPlaceholder}
                value={repository}
                onValueChange={on.changeRepository}
                isInvalid={isBindFailed}
                errorMessage={isBindFailed ? labels.repoFailed : undefined}
            />
        </Dialog>
    )
}
