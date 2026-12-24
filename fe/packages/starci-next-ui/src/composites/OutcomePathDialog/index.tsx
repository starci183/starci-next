import type { ReactNode } from "react"
import { Badge, Button, Dialog, Heading, Link, Stack, Text, Timeline } from "@starci/grammar/common"

/** One check of the done outcome, in words. */
export type OutcomeCheckView = {
    readonly text: string
}

/** One step of a stage, in words. */
export type OutcomeStepView = {
    readonly id: string
    readonly title: string
    /** The part the step sends to, in words. */
    readonly part: string
    readonly href: string
}

/** One stage of a path with its steps. */
export type OutcomeStageView = {
    readonly id: string
    readonly title: string
    readonly steps: ReadonlyArray<OutcomeStepView>
}

/** One outcome path opened in full, every word resolved. */
export type OutcomePathDetailView = {
    readonly id: string
    readonly title: string
    /** The promise of the path, the first line of the dialog. */
    readonly pitch: string
    readonly checks: ReadonlyArray<OutcomeCheckView>
    readonly stages: ReadonlyArray<OutcomeStageView>
    readonly isCurrent: boolean
}

/** The fixed words of the path dialog. */
export type OutcomePathDialogLabels = {
    readonly checksTitle: string
    readonly checksNote: string
    readonly stagesTitle: string
    readonly timeline: string
    readonly close: string
    readonly choose: string
    readonly switchTo: string
    readonly current: string
}

/** The dialog of one path. */
type OutcomePathDialogProps = {
    /** The path to show, or undefined while the dialog is shut. */
    readonly path: OutcomePathDetailView | undefined
    readonly hasActive: boolean
    readonly labels: OutcomePathDialogLabels
    readonly isPending: boolean
    /** What stands at the top of the body: why the choice made here was refused. */
    readonly notice: ReactNode
    readonly onOpenChange: (isOpen: boolean) => void
    readonly onChoose: (id: string) => void
}

/** The steps of one stage as the entry of the timeline holds them: the part above, the step under it, wrapping when it is long. */
type StageStepsProps = { readonly steps: ReadonlyArray<OutcomeStepView> }

const StageSteps = (props: StageStepsProps) => (
    <Stack gap="row">
        {props.steps.map((step) => (
            <Stack key={step.id} gap="identity">
                <Text as="span" tone="muted">
                    {step.part}
                </Text>
                <Text as="span">
                    <Link href={step.href}>{step.title}</Link>
                </Text>
            </Stack>
        ))}
    </Stack>
)

/** The body of the dialog: how done is counted and the stages in order; the done statement was read on the card. */
type PathBodyProps = {
    readonly path: OutcomePathDetailView
    readonly labels: OutcomePathDialogLabels
    readonly notice: ReactNode
}

const PathBody = (props: PathBodyProps) => (
    <Stack gap="section">
        {props.notice}
        <Text as="p">{props.path.pitch}</Text>
        <Stack gap="row">
            <Heading level={3}>{props.labels.checksTitle}</Heading>
            <Text as="p" tone="muted">
                {props.labels.checksNote}
            </Text>
            {props.path.checks.map((check) => (
                <Text key={check.text} as="p">
                    {check.text}
                </Text>
            ))}
        </Stack>
        <Stack gap="row">
            <Heading level={3}>{props.labels.stagesTitle}</Heading>
            <Timeline
                label={props.labels.timeline}
                items={props.path.stages.map((stage) => ({
                    id: stage.id,
                    title: stage.title,
                    description: <StageSteps steps={stage.steps} />,
                }))}
            />
        </Stack>
    </Stack>
)

/** The footer command: follow the path; a path the learner already follows has none, its state stands by the title. */
type PathFooterProps = Omit<OutcomePathDialogProps, "path" | "onOpenChange" | "notice"> & {
    readonly path: OutcomePathDetailView
}

const PathFooter = (props: PathFooterProps) => (
    <Button variant="primary" isPending={props.isPending} onPress={() => props.onChoose(props.path.id)}>
        {props.hasActive ? props.labels.switchTo : props.labels.choose}
    </Button>
)

/** A path opened in full: how done is counted, and its stages with the parts each step opens. */
export const OutcomePathDialog = (props: OutcomePathDialogProps) => {
    const { path } = props
    return (
        <Dialog
            isOpen={path !== undefined}
            onOpenChange={props.onOpenChange}
            title={path?.title ?? ""}
            closeLabel={props.labels.close}
            size="lg"
            description={path?.isCurrent === true ? <Badge state="inProgress">{props.labels.current}</Badge> : undefined}
            footer={path === undefined || path.isCurrent ? undefined : <PathFooter {...props} path={path} />}
        >
            {path === undefined ? null : (
                <PathBody path={path} labels={props.labels} notice={path.isCurrent ? null : props.notice} />
            )}
        </Dialog>
    )
}
