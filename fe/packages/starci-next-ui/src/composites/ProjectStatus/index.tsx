import { DescriptionList, Section, Stack, type ListRowData, Badge, Cluster, Text } from "@starci/grammar/common"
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

/** Whether the settled project has no repository yet: its row then stands with the commands, not with what is only read. */
const isRepoMissing = (props: ProjectStatusProps): boolean => !props.isLoading && props.view.repo === ""

/** The rows of the things the learner runs or changes: the repository while there is none, the address, the server probes, the machine and the CI secret. */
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
    const repoRow: ListRowData = {
        id: "repo",
        title: labels.asideRepo,
        description: labels.noRepo,
        control: <RepoCard {...props} />,
    }
    return [
        ...(isRepoMissing(props) ? [repoRow] : []),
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
            action: {
                label: busy.isRotating ? labels.rotating : labels.rotate,
                isPending: busy.isRotating,
                press: props.on.rotate,
            },
        },
    ]
}

/**
 * The state of the proof of a project: what is only read (the attached repository, the signed CI run) on the ground, then the rows of
 * what the learner runs or changes.
 */
export const ProjectStatus = (props: ProjectStatusProps) => {
    const { labels, view } = props
    const unattested = `${view.ci.label}. ${labels.ciNote}`
    const repoFact = { id: "repo", term: labels.asideRepo, description: view.repoLabel }
    return (
        <Stack gap="section">
            <Section ariaLabel={isRepoMissing(props) ? labels.asideCi : labels.asideRepo}>
                <DescriptionList
                    isLoading={props.isLoading}
                    items={[
                        ...(isRepoMissing(props) ? [] : [repoFact]),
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
