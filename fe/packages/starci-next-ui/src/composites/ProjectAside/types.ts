import type { InlineStatusState } from "@starci/grammar/common"

/** The tone of a state chip. */

/** One state chip: its words and its run state; without a state the words are not a chip. */
export type ChipView = { readonly label: string; readonly state: InlineStatusState | undefined }

/** One probe of the last run, already in words. */
export type ProbeLineView = { readonly id: string; readonly text: string; readonly chip: ChipView }

/** The learner's machine as the page states it: whether one is paired, whether it is connected now, and which one it is. */
export type ProjectMachineView = {
    readonly isPaired: boolean
    readonly isOnline: boolean
    /** The machine's name and, while it is away, when it was last seen; for no machine, that there is none. */
    readonly summary: string
}

/** One milestone row: name, the proved count in words, a bar from 0 to 100 and its state chip. */
export type MilestoneRowView = {
    readonly id: string
    readonly title: string
    readonly meta: string
    readonly provedCount: number
    readonly conceptCount: number
    readonly chip: ChipView
    readonly href: string
}

/** One row of the latest runs: what ran, its detail, the verdict (none before a verdict) and when. */
export type RunRowView = {
    readonly id: string
    readonly kind: string
    readonly detail: string
    readonly verdict: ChipView | undefined
    /** An RFC 3339 timestamp, or empty when the server sent none. */
    readonly at: string
}

/** One experience item the project earned so far: its name and how many. */
export type ExperienceRowView = { readonly id: string; readonly title: string; readonly count: number }

/** The project as it is drawn: every word is already resolved. */
export type ProjectDetailView = {
    readonly title: string
    /** The muted line under the title: repo, stack, language joined by dots. */
    readonly meta: string
    readonly state: ChipView
    readonly repo: string
    /** The repo as text without the scheme. */
    readonly repoLabel: string
    readonly milestones: ReadonlyArray<MilestoneRowView>
    readonly runs: ReadonlyArray<RunRowView>
    readonly experience: ReadonlyArray<ExperienceRowView>
    readonly probes: ReadonlyArray<ProbeLineView>
    readonly ci: ChipView
    readonly ciLine: string
    readonly deployedUrl: string
    /** What is failing right now, in words; absent when nothing is. */
    readonly broken?: BrokenView
    /** The answer each closed row says. */
    readonly summaries: SummariesView
}

/** The notice of a red CI run or a failed probe: what broke and what it costs, and whether the way out is to probe again. */
export type BrokenView = {
    readonly title: string
    readonly description: string
    readonly canProbeAgain: boolean
}

/** The closed rows of the page, each with its answer. */
export type SummariesView = { readonly probes: string; readonly runs: string; readonly experience: string }

type ProjectDetailLabelsConnectFlowItem = { readonly title: string; readonly note: string }

/** The fixed words of the project page. */
export type ProjectDetailLabels = {
    readonly pageTitle: string
    readonly pageHref: string
    readonly breadcrumbs: string
    readonly experienceHref: string
    readonly devicesHref: string
    readonly notFound: string
    readonly notFoundText: string
    readonly back: string
    readonly noRepo: string
    readonly milestones: string
    readonly runsTitle: string
    readonly colKind: string
    readonly colDetail: string
    readonly colResult: string
    readonly colAt: string
    readonly runsEmpty: string
    readonly expTitle: string
    readonly expLink: string
    readonly expEmpty: string
    readonly probesTitle: string
    readonly deployTitle: string
    readonly deployText: string
    readonly deployedLabel: string
    readonly deployedHint: string
    readonly saveDeployed: string
    readonly runProbes: string
    readonly runProbesNeedsUrl: string
    readonly runningProbes: string
    readonly sync: string
    readonly syncing: string
    readonly asideRepo: string
    readonly asideCi: string
    readonly ciNote: string
    readonly deviceTitle: string
    readonly deviceOnline: string
    readonly deviceNote: string
    readonly deviceConnect: string
    /** The way to the page of the machines, when one is paired or the state is not known. */
    readonly deviceManage: string
    readonly secretTitle: string
    readonly secretText: string
    readonly rotate: string
    readonly rotating: string
    /** The question asked before the secret is rotated: what follows for the old secret and for CI. */
    readonly rotateTitle: string
    readonly rotateText: string
    readonly rotateConfirm: string
    readonly newSecret: string
    readonly copy: string
    readonly copied: string
    readonly copyFailed: string
    readonly layoutTitle: string
    readonly layoutTree: string
    readonly layoutTests: string
    readonly layoutTestsText: string
    readonly layoutFlow: string
    readonly emptyMilestones: string
    readonly repoLinked: string
    readonly connectTitle: string
    readonly connectNote: string
    readonly connectFlow: ReadonlyArray<ProjectDetailLabelsConnectFlowItem>
    readonly connectSteps: ReadonlyArray<string>
    readonly change: string
    /** The command that saves the first deployed address, while none is saved. */
    readonly addAddress: string
    /** The command that attaches the first repository, while the project has none. */
    readonly attachRepo: string
    /** The title of the editor and its save command, once a repository is attached. */
    readonly changeRepo: string
    readonly repoText: string
    readonly repoField: string
    readonly repoPlaceholder: string
    readonly saveRepo: string
    readonly saveRepoNeedsUrl: string
    readonly repoNotGithub: string
    /** The accessible name of the repository row's menu of further commands. */
    readonly repoMenu: string
    /** The command that removes the attached repository, and the question asked before it. */
    readonly removeRepo: string
    readonly removeRepoTitle: string
    readonly removeRepoText: string
    readonly cancel: string
    readonly notSaved: string
    readonly probeRowTitle: string
    readonly proofTitle: string
    readonly factsTitle: string
    readonly openMilestone: string
    readonly newSecretTitle: string
    readonly newSecretText: string
    readonly flowTitle: string
    readonly flowSummary: string
    readonly layoutSummary: string
    readonly detailsLabel: string
}

/** Which dialog of the repository stands open. */
export type RepoDialog = "edit" | "remove" | undefined

/** What the learner typed or was handed on the page, apart from the read. */
export type ProjectDetailFields = {
    /** The deployed address in the field. */
    readonly deployed: string
    /** Why the server refused the deployed address last sent, said under its field; typing clears it. */
    readonly deployedProblem: string | undefined
    /** The repository address in the field. */
    readonly repo: string
    /** The address last sent was refused as not a GitHub repository; typing clears it. */
    readonly isRepoRefused: boolean
    readonly repoDialog: RepoDialog
    readonly secret: string | undefined
    /** The active language, for the times of the runs. */
    readonly locale: string
}

/** Which commands of the page are running; each flag is the pending prop of its own button. */
export type ProjectDetailBusy = {
    readonly isSaving: boolean
    readonly isAttaching: boolean
    readonly isProbing: boolean
    readonly isSyncing: boolean
    readonly isRotating: boolean
}

/** The data every card of the well reads: the settled project, the words, and whether the first read is still running. */
export type CardProps = {
    readonly view: ProjectDetailView
    readonly labels: ProjectDetailLabels
    readonly isLoading: boolean
}

/** The commands of the deployed-address card. */
export type DeployCommands = {
    readonly deployed: (value: string) => void
    /** Sends the address; true once the server took it. */
    readonly saveDeployed: () => Promise<boolean>
    readonly runProbes: () => void
}

/** What the deployed-address card needs: the field, the busy flags and the commands. */
export type DeployCardProps = CardProps & {
    readonly fields: ProjectDetailFields
    readonly busy: ProjectDetailBusy
    readonly on: DeployCommands
}

/** The commands of the repository editor. */
export type RepoCommands = {
    readonly repo: (value: string) => void
    /** Sends the address; true once the server took it, false when it was not sent or was refused. */
    readonly saveRepo: () => boolean | Promise<boolean>
    /** Rejects when the removal is refused. */
    readonly removeRepo: () => Promise<void>
    /** Opens a dialog of the repository, or closes it. */
    readonly openRepoDialog: (dialog: RepoDialog) => void
}

/** What the dialogs of the repository need: the project, the words, the field, the busy flags and the commands. */
export type RepoDialogsProps = Pick<DeployCardProps, "view" | "labels" | "fields" | "busy"> & {
    readonly on: RepoCommands
}
