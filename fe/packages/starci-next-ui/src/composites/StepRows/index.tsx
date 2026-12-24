import { CopyField, Stack, Text } from "@starci/grammar/common"
import { HighlightedFence, type HighlightedFenceCopy } from "../../branches/HighlightedCode/fence"
/** One install or sign-in step of a setup guide: its title, the command to run when it has one, and the line under it. */
export type DevicesPairStep = { readonly title: string; readonly command: string | undefined; readonly note: string }

/** The words of the Copy command, the failed copy included. */
export type StepRowsCopy = HighlightedFenceCopy & { readonly copyError: string }

/** What the step rows need: the steps. */
type StepRowsProps = {
    readonly steps: ReadonlyArray<DevicesPairStep>
    /** The first read has no data yet: the words draw as skeleton geometry and no command shows. */
    readonly isLoading?: boolean
    /** The words of the Copy command each command block carries. */
    readonly copy?: StepRowsCopy
}

/** The longest command the copy field shows whole at the phone width. */
const ONE_LINE_CHARS = 32

type StepCommandProps = { readonly title: string; readonly command: string; readonly copy: StepRowsCopy | undefined }

/** What the body of one step needs. */
type StepBodyProps = {
    readonly step: DevicesPairStep
    readonly isLoading?: boolean
    readonly copy: StepRowsCopy | undefined
}

/** The command of a step: a copy field when it fits one line on a phone, else a code block. */
const StepCommand = (props: StepCommandProps) => {
    const { command, copy } = props
    if (copy === undefined) return <HighlightedFence code={command} language="bash" />
    if (command.length > ONE_LINE_CHARS || command.includes("\n")) {
        return <HighlightedFence code={command} language="bash" copy={copy} />
    }
    return (
        <CopyField
            label={props.title}
            isLabelHidden
            value={command}
            copyLabel={copy.copy}
            copiedLabel={copy.copied}
            copyErrorLabel={copy.copyError}
        />
    )
}

/** The command to run, when there is one, and the line under it. */
export const StepBody = (props: StepBodyProps) => (
    <>
        {props.step.command === undefined || props.isLoading === true ? null : (
            <StepCommand title={props.step.title} command={props.step.command} copy={props.copy} />
        )}
        <Text role="body" tone="muted" isLoading={props.isLoading === true}>
            {props.step.note}
        </Text>
    </>
)

/** The pairing steps as numbered rows, with the command of a step under its title. */
export const StepRows = (props: StepRowsProps) => (
    <Stack gap="row">
        {props.steps.map((step, index) => (
            <Stack key={step.title} gap="identity">
                <Text role="label.item" isLoading={props.isLoading === true}>{`${index + 1}. ${step.title}`}</Text>
                <StepBody step={step} isLoading={props.isLoading === true} copy={props.copy} />
            </Stack>
        ))}
    </Stack>
)
