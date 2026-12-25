import type { ReactNode } from "react"
import {
    Accordion,
    Alert,
    Badge,
    Button,
    Cluster,
    CopyField,
    Grid,
    IconTile,
    Input,
    Section,
    Stack,
    SurfaceCard,
    Tabs,
    Text,
} from "@starci/grammar/common"
import { Confetti } from "../../branches/Confetti"
import { ITEM_TILE } from "../../leaves/Icon"
import { LabBoot, StageRow } from "./Boot"
import type {
    LabBootLabels,
    LabBootView,
    LabOsId,
    LabReadyLabels,
    LabReadyView,
    LabSetupLabels,
    LabSetupView,
    LessonLabActions,
} from "./types"

/** What the setup page needs: the view, the boot once started, the closing line once ready, the words and what the learner does. */
type LabSetupProps = {
    /** The lab's notice (the machine lost, the boot failed), drawn at the top of the main column, never across both columns. */
    readonly notice?: ReactNode
    readonly setup: LabSetupView
    readonly boot: LabBootView | undefined
    readonly ready: LabReadyView | undefined
    readonly labels: LabSetupLabels
    readonly bootLabels: LabBootLabels
    readonly readyLabels: LabReadyLabels
    readonly isLoading: boolean
    readonly on: Pick<LessonLabActions, "selectOs" | "newCode" | "changeDir" | "startLab">
}

/** The OS id a tab key names, or undefined for a key that is none of the three. */
const osOf = (labels: LabSetupLabels, key: string): LabOsId | undefined => labels.os.find((os) => os.id === key)?.id

type CommandFieldProps = { readonly label: string; readonly value: string; readonly labels: LabSetupLabels }

/** A command the learner copies, labelled by its step. */
const CommandField = (props: CommandFieldProps) => (
    <CopyField
        label={props.label}
        isLabelHidden
        value={props.value}
        copyLabel={props.labels.copy}
        copiedLabel={props.labels.copied}
        copyErrorLabel={props.labels.copyFailed}
    />
)

/** Where a setup step stands: finished, the one the learner is on, or still ahead. */
type StepPhase = "done" | "current" | "pending"

/** The three steps in order, each with the identity glyph its tile shows while it is not finished. */
type StepId = "install" | "pair" | "dir"

/**
 * Where each step stands, read from the facts the page has: the relay was installed once the machine is paired, the machine is paired and
 * reachable once its relay is online, and the folder step is done once the lab is ready. The first step not done is the current one.
 */
const stepPhasesOf = (setup: LabSetupView, ready: LabReadyView | undefined): Readonly<Record<StepId, StepPhase>> => {
    const done: Readonly<Record<StepId, boolean>> = {
        install: setup.isPaired,
        pair: setup.isOnline,
        dir: ready !== undefined,
    }
    const order: ReadonlyArray<StepId> = ["install", "pair", "dir"]
    const current = order.find((id) => !done[id])
    const phaseOf = (id: StepId): StepPhase => {
        if (done[id]) return "done"
        return id === current ? "current" : "pending"
    }
    return { install: phaseOf("install"), pair: phaseOf("pair"), dir: phaseOf("dir") }
}

/** The number of each step, shown on its tile while it is not finished. */
const STEP_NUMBERS: Readonly<Record<StepId, number>> = { install: 1, pair: 2, dir: 3 }

/** What a step's tile needs: which step it leads and where that step stands. */
type StepTileProps = { readonly id: StepId; readonly phase: StepPhase }

/**
 * The leading tile of a step: Grammar's round status mark
 * (`IconTile state`) with the step's number as its subject, the plate the step's phase: the current one waiting on the learner, a step ahead
 * not run, a finished one the mark's own tick. Decorative: the step's words and its controls say where it stands.
 */
const StepTile = (props: StepTileProps) => {
    // A step of a procedure is a line to read: the round 20 (owner 2026-11-28, the tile sizes), its number, the tick once done.
    if (props.phase === "done") return <IconTile state="done" {...ITEM_TILE} />
    return (
        <IconTile
            step={STEP_NUMBERS[props.id]}
            tone={props.phase === "current" ? "warning" : "neutral"}
            {...ITEM_TILE}
        />
    )
}

/** What a step's head needs: its tile's step and phase, and its title. */
type StepHeadProps = StepTileProps & { readonly title: string }

/** The head of a step: its tile beside its title. */
const StepHead = (props: StepHeadProps) => (
    <Cluster gap="row" align="center" wrap={false}>
        <StepTile id={props.id} phase={props.phase} />
        <Text role="label.item">{props.title}</Text>
    </Cluster>
)

/** What a step needs: the view, its words, what the learner does and where it stands. */
type StepProps = Pick<LabSetupProps, "setup" | "labels" | "on"> & { readonly phase: StepPhase }

/** The folder step also knows whether the lab is already built: building it again is then no longer the page's primary command. */
type DirStepProps = StepProps & { readonly isBuilt: boolean }

/** Step 1: the install command, the same on every OS, with the Docker note of the OS on screen. */
const InstallStep = (props: StepProps) => {
    const { setup, labels } = props
    const current = labels.os.find((os) => os.id === setup.os) ?? labels.os[0]
    return (
        <Stack gap="row">
            <StepHead id="install" phase={props.phase} title={labels.installStep} />
            <CommandField label={labels.installStep} value={setup.installCommand} labels={labels} />
            {current === undefined ? null : (
                <Text role="body" tone="muted">
                    {current.docker}
                </Text>
            )}
        </Stack>
    )
}

/** The OS choices as the two to four options of a pill, or undefined while the catalog is not whole. */
const osItemsOf = (labels: LabSetupLabels) => {
    const [windows, macos, linux] = labels.os
    if (windows === undefined || macos === undefined || linux === undefined) return undefined
    return [
        { id: windows.id, label: windows.label },
        { id: macos.id, label: macos.label },
        { id: linux.id, label: linux.label },
    ] as const
}

/** Step 2: the pairing command with its one-use code, or the machine once it is paired. */
const pairStatusOf = (setup: LabSetupView, labels: LabSetupLabels): string => {
    if (!setup.isOnline) return labels.notConnected
    return labels.connected(setup.machine)
}

const PairStep = (props: StepProps) => {
    const { setup, labels } = props
    if (setup.isPaired)
        return (
            <Stack gap="row">
                <StepHead id="pair" phase={props.phase} title={labels.pairStep} />
                <Text role="body" tone="muted">
                    {pairStatusOf(setup, labels)}
                </Text>
            </Stack>
        )
    return (
        <Stack gap="row">
            <StepHead id="pair" phase={props.phase} title={labels.pairStep} />
            {setup.pairCommand === "" ? null : (
                <CommandField label={labels.pairStep} value={setup.pairCommand} labels={labels} />
            )}
            <Text role="body" tone="muted">
                {labels.codeNote}
            </Text>
            <Cluster gap="inline">
                <Button variant="border" isPending={setup.isIssuing} onPress={props.on.newCode}>
                    {labels.newCode}
                </Button>
            </Cluster>
            <Text role="body" tone="muted" live="polite">
                {labels.waiting}
            </Text>
        </Stack>
    )
}

/** Step 3: the folder on the learner's machine and the one command that downloads the code and builds the lab. */
const DirStep = (props: DirStepProps) => {
    const { setup, labels } = props
    const startLabel = props.isBuilt ? labels.restart : labels.start
    return (
        <Stack gap="row">
            <StepHead id="dir" phase={props.phase} title={labels.dirStep} />
            <Input
                id="course-lab-dir"
                name="dir"
                label={labels.dirLabel}
                description={labels.dirNote}
                value={setup.dir}
                onValueChange={props.on.changeDir}
                isInvalid={setup.dirError !== ""}
                errorMessage={setup.dirError === "" ? undefined : setup.dirError}
            />
            <Text role="body" tone="muted">
                {labels.portNote}
            </Text>
            <Cluster gap="inline" wrap align="center">
                <Button
                    variant={props.isBuilt ? "border" : "primary"}
                    isDisabled={!setup.isOnline || setup.dirError !== ""}
                    isPending={setup.isStarting}
                    onPress={props.on.startLab}
                >
                    {setup.isStarting ? labels.starting : startLabel}
                </Button>
                {setup.isOnline ? null : (
                    <Text role="body" tone="muted">
                        {setup.isPaired ? labels.startReasonOffline : labels.startReason}
                    </Text>
                )}
            </Cluster>
        </Stack>
    )
}

/** Before the lab was asked to start: the five stages the relay will run as icon tiles not run yet, and the note on the first time. */
const BootPlan = (props: Pick<LabSetupProps, "bootLabels">) => (
    <Stack gap="row">
        <Text role="label.item">{props.bootLabels.title("")}</Text>
        {props.bootLabels.plan.map((stage, index) => (
            <StageRow key={stage} index={index} state="notRun" label={stage} duration="" />
        ))}
        <Text role="caption" tone="muted">
            {props.bootLabels.firstTime}
        </Text>
    </Stack>
)

/** The state of a paired machine's relay, the badge at the end of the machine card's head: stopped in warning, running in success. */
const RelayBadge = (props: Pick<LabSetupProps, "setup" | "labels">) => {
    const { setup, labels } = props
    return (
        <Badge tone={setup.isOnline ? "success" : "warning"} isDot isLive>
            {setup.isOnline ? labels.relayOn : labels.relayOff}
        </Badge>
    )
}

/** The muted words beside the card's title: the machine's name, or that no machine is paired yet (nothing started, so no badge). */
const machineFactOf = (setup: LabSetupView, labels: LabSetupLabels): string =>
    setup.isPaired ? setup.machine : labels.notPaired

/**
 * The machine card in the rail of the setup page: the relay's state on the learner's machine as the badge of its head (the online machine's
 * name beside the title), the stages it runs (planned until the lab is asked to start, then live with their times) and, once the first run
 * is done, the file to open.
 */
const MachineCard = (props: Omit<LabSetupProps, "notice" | "on">) => {
    const { setup, labels, ready } = props
    const fact = machineFactOf(setup, labels)
    return (
        <SurfaceCard
            label={labels.machineTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            {...(fact === "" ? {} : { fact })}
            {...(setup.isPaired ? { labelEnd: <RelayBadge setup={setup} labels={labels} /> } : {})}
        >
            <Stack gap="section">
                {props.boot === undefined ? (
                    <BootPlan bootLabels={props.bootLabels} />
                ) : (
                    <LabBoot boot={props.boot} labels={props.bootLabels} isLoading={props.isLoading} />
                )}
                {ready === undefined ? null : (
                    <Alert
                        tone="affirmative"
                        title={props.readyLabels.title}
                        description={
                            ready.learnerFile === ""
                                ? props.readyLabels.openAny
                                : props.readyLabels.openFile(ready.learnerFile)
                        }
                    />
                )}
            </Stack>
        </SurfaceCard>
    )
}

/**
 * The setup page of the lab, split in two (owner 2026-11-27): in the main column what the relay does, the OS tabs and the three steps in
 * order (install it, pair the machine, choose the folder and build the lab), each led by its tile (done, current or ahead); in the rail the
 * machine card, which follows the relay and the boot live and names the file to open once the first run is done.
 */
export const LabSetup = (props: LabSetupProps) => {
    const { labels } = props
    const phases = stepPhasesOf(props.setup, props.ready)
    const osItems = osItemsOf(labels)
    return (
        <Grid
            kind="main-rail"
            railWidth="wide"
            align="start"
            primary={
                // The main column at the reading measure, centred in its track like the intro's; the rail stays on the right edge
                //.
                <Stack gap="section" measure="reading">
                    {/* The lab built on the learner's machine is the moment the setup waited for. */}
                    <Confetti when={props.ready !== undefined} />
                    {props.notice}
                    {/* The page's one section head, drawn like every other section of a lesson (title.section 16 / 500, lessons.md "Type scale"). */}
                    <Section
                        title={labels.title}
                        headingLevel={2}
                        action={
                            osItems === undefined ? undefined : (
                                <Tabs
                                    appearance="primary"
                                    label={labels.osTabs}
                                    selectedKey={props.setup.os}
                                    items={osItems}
                                    onSelect={(key) => {
                                        const os = osOf(labels, key)
                                        if (os !== undefined) props.on.selectOs(os)
                                    }}
                                />
                            )
                        }
                    >
                        <Text tone="muted">{labels.note}</Text>
                    </Section>
                    {/* Each step is a group of its own: the steps stand further apart than the parts of one step. */}
                    <InstallStep setup={props.setup} labels={labels} on={props.on} phase={phases.install} />
                    <PairStep setup={props.setup} labels={labels} on={props.on} phase={phases.pair} />
                    <DirStep
                        setup={props.setup}
                        labels={labels}
                        on={props.on}
                        phase={phases.dir}
                        isBuilt={props.ready !== undefined}
                    />
                    {/* The AI tutor, optional and set up once here (owner 2026-11-28): support of the three steps, so it folds
                                under them: the lab's MCP server for the assistant in the learner's editor, run in the lab folder. */}
                    <Accordion
                        label={labels.mcpTitle}
                        headingLevel={3}
                        items={[
                            {
                                id: "mcp",
                                title: labels.mcpTitle,
                                summary: labels.mcpSummary,
                                content: (
                                    <Stack gap="identity">
                                        <Text role="body" tone="muted">
                                            {labels.mcpNote}
                                        </Text>
                                        <CommandField
                                            label={labels.mcpTitle}
                                            value={labels.mcpCommand}
                                            labels={labels}
                                        />
                                    </Stack>
                                ),
                            },
                        ]}
                    />
                </Stack>
            }
            rail={<MachineCard {...props} />}
        />
    )
}
