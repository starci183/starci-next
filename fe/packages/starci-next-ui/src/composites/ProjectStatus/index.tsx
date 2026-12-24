import {
    AlertDialog,
    Badge,
    Button,
    Cluster,
    DescriptionList,
    Section,
    Stack,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { DeployCard } from "../DeployCard"
import type {
    CardProps,
    DeployCommands,
    ProjectDetailBusy,
    ProjectDetailFields,
    RepoCommands,
} from "../ProjectAside/types"
import { RepoCard } from "../RepoCard"

type ProjectStatusPropsOn = DeployCommands & RepoCommands & { readonly rotate: () => void }

/** What the proof part needs: the project, the words, the typed fields, the busy flags and the commands. */
type ProjectStatusProps = CardProps & {
    readonly fields: ProjectDetailFields
    readonly busy: ProjectDetailBusy
    readonly on: ProjectStatusPropsOn
}

/** The command that rotates the CI secret: it asks first, since the old secret stops working and CI fails until the new one is saved. */
const SecretRotate = ({ labels, busy, on }: Pick<ProjectStatusProps, "labels" | "busy" | "on">) => (
    <AlertDialog
        title={labels.rotateTitle}
        description={labels.rotateText}
        confirmLabel={labels.rotateConfirm}
        cancelLabel={labels.cancel}
        trigger={
            <Button variant="border" isPending={busy.isRotating}>
                {busy.isRotating ? labels.rotating : labels.rotate}
            </Button>
        }
        onConfirm={on.rotate}
    />
)

/** The rows of the things the learner runs or changes: the repository, the deployed address, the server probes, the machine and the CI secret. */
const proofRowsOf = (props: ProjectStatusProps): ReadonlyArray<ListRowData> => {
    const { labels, view, busy } = props
    const hasUrl = view.deployedUrl !== ""
    // A red probe already offers the run in the page's notice at the top: the row then only says the count.
    const probeAction =
        view.broken?.canProbeAgain === true
            ? {}
            : {
                  action: {
                      label: busy.isProbing ? labels.runningProbes : labels.runProbes,
                      isPending: busy.isProbing,
                      isDisabled: !hasUrl || busy.isProbing,
                      press: props.on.runProbes,
                  },
              }
    return [
        {
            id: "repo",
            title: labels.asideRepo,
            description: view.repo === "" ? labels.noRepo : view.repoLabel,
            control: <RepoCard {...props} />,
        },
        {
            id: "deployed",
            title: labels.deployTitle,
            description: hasUrl ? view.deployedUrl : labels.notSaved,
            control: <DeployCard {...props} />,
        },
        {
            id: "probes",
            title: labels.probeRowTitle,
            description: hasUrl ? view.summaries.probes : labels.runProbesNeedsUrl,
            ...probeAction,
        },
        {
            id: "device",
            title: labels.deviceTitle,
            description: labels.deviceNote,
            action: { label: labels.deviceConnect, href: labels.devicesHref },
        },
        {
            id: "secret",
            title: labels.secretTitle,
            description: labels.secretText,
            control: <SecretRotate {...props} />,
        },
    ]
}

/**
 * The state of the proof of a project: what is only read (the signed CI run) on the ground, then the rows of
 * what the learner runs or changes.
 */
export const ProjectStatus = (props: ProjectStatusProps) => {
    const { labels, view } = props
    const unattested = `${view.ci.label}. ${labels.ciNote}`
    return (
        <Stack gap="section">
            <Section ariaLabel={labels.asideCi}>
                <DescriptionList
                    isLoading={props.isLoading}
                    items={[
                        {
                            id: "ci",
                            term: labels.asideCi,
                            description:
                                view.ci.state === undefined ? (
                                    unattested
                                ) : (
                                    <Cluster gap="inline" wrap align="center">
                                        <Badge state={view.ci.state}>{view.ci.label}</Badge>
                                        <Text>{view.ciLine}</Text>
                                    </Cluster>
                                ),
                        },
                    ]}
                />
            </Section>
            <Section
                kind="list"
                layout="settings"
                title={labels.proofTitle}
                headingLevel={2}
                isLoading={props.isLoading}
                items={proofRowsOf(props)}
                empty={null}
            />
        </Stack>
    )
}
