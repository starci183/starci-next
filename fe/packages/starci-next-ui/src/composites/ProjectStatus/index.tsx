import { AlertDialog, Button, DescriptionList, Section, Stack, Text, type ListRowData } from "@starci/grammar/common"
import { DeployCard } from "../DeployCard"
import type {
    CardProps,
    DeployCommands,
    ProjectDetailBusy,
    ProjectDetailFields,
    ProjectMachineView,
    RepoCommands,
} from "../ProjectAside/types"
import { StateMark } from "../StateMark"

type ProjectStatusPropsOn = DeployCommands & RepoCommands & { readonly rotate: () => Promise<void> }

/** What the proof part needs: the project, the words, the typed fields, the busy flags and the commands. */
type ProjectStatusProps = CardProps & {
    /** The learner's machine; undefined while its read runs or failed, when the row states nothing about it. */
    readonly machine: ProjectMachineView | undefined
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
            <Button variant="danger" isPending={busy.isRotating}>
                {busy.isRotating ? labels.rotating : labels.rotate}
            </Button>
        }
        onConfirm={on.rotate}
    />
)

/**
 * Whether the server probes are run from their row: only with a deployed address, and not while a red probe offers the run in
 * the page's notice at the top. Otherwise the probes are a fact, said with the CI run, never a row without its command.
 */
const isProbeRunHere = (props: ProjectStatusProps): boolean =>
    props.view.deployedUrl !== "" && props.view.broken?.canProbeAgain !== true

/** The repository: its address, the command that attaches or changes it, and once attached the menu that removes it. */
const repoRowOf = ({ labels, view, busy, on }: ProjectStatusProps): ListRowData => {
    const isAttached = view.repo !== ""
    return {
        id: "repo",
        title: labels.asideRepo,
        description: isAttached ? view.repoLabel : labels.noRepo,
        action: {
            label: isAttached ? labels.change : labels.attachRepo,
            // Attaching the repository is the next step of a project without one, unless something is broken: its alert holds the filled button.
            variant: isAttached || view.broken !== undefined ? "border" : "primary",
            isPending: busy.isAttaching,
            press: () => on.openRepoDialog("edit"),
        },
        ...(isAttached
            ? {
                  menu: {
                      label: labels.repoMenu,
                      entries: [
                          {
                              id: "remove",
                              label: labels.removeRepo,
                              tone: "danger",
                              onAction: () => on.openRepoDialog("remove"),
                          },
                      ],
                  },
              }
            : {}),
    }
}

/** The learner's machine: which one is paired and whether it is connected, or the way to connect the first. */
const machineRowOf = ({ labels, machine }: ProjectStatusProps): ListRowData => ({
    id: "device",
    title: labels.deviceTitle,
    description: machine === undefined ? labels.deviceNote : `${machine.summary}. ${labels.deviceNote}`,
    ...(machine?.isOnline === true ? { badges: [{ label: labels.deviceOnline, state: "done" }] } : {}),
    action: {
        label: machine?.isPaired === false ? labels.deviceConnect : labels.deviceManage,
        href: labels.devicesHref,
        endArrow: true,
    },
})

/** The rows of the things the learner runs or changes: the repository, the deployed address, the server probes, the machine and the CI secret. */
const proofRowsOf = (props: ProjectStatusProps): ReadonlyArray<ListRowData> => {
    const { labels, view, busy } = props
    const hasUrl = view.deployedUrl !== ""
    // With no repository and no signed run, attaching it is the current step of the connect steps above, which carry its button.
    const repo: ReadonlyArray<ListRowData> = view.repo === "" && view.ci.state === undefined ? [] : [repoRowOf(props)]
    const probes: ReadonlyArray<ListRowData> = isProbeRunHere(props)
        ? [
              {
                  id: "probes",
                  title: labels.probeRowTitle,
                  description: view.summaries.probes,
                  action: {
                      label: busy.isProbing ? labels.runningProbes : labels.runProbes,
                      isPending: busy.isProbing,
                      isDisabled: busy.isProbing,
                      press: props.on.runProbes,
                  },
              },
          ]
        : []
    return [
        ...repo,
        {
            id: "deployed",
            title: labels.deployTitle,
            description: hasUrl ? view.deployedUrl : labels.notSaved,
            control: <DeployCard {...props} />,
        },
        ...probes,
        machineRowOf(props),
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
    const hasUrl = view.deployedUrl !== ""
    const ci = {
        id: "ci",
        term: labels.asideCi,
        description:
            view.ci.state === undefined ? (
                unattested
            ) : (
                <Stack gap="identity">
                    <StateMark state={view.ci.state} label={view.ci.label} />
                    <Text tone="muted">{view.ciLine}</Text>
                </Stack>
            ),
    }
    const probes = {
        id: "probes",
        term: labels.probeRowTitle,
        description: hasUrl ? view.summaries.probes : labels.runProbesNeedsUrl,
    }
    return (
        <Stack gap="section">
            <Section title={labels.factsTitle} headingLevel={2}>
                <DescriptionList
                    isDivided
                    isLoading={props.isLoading}
                    items={isProbeRunHere(props) ? [ci] : [ci, probes]}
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
