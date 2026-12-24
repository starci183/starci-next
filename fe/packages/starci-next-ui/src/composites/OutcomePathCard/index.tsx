import { Badge, Button, Cluster, Heading, Stack, SurfaceCard, Text } from "@starci/grammar/common"

/** One outcome path as its card shows it, every word resolved. */
export type OutcomePathView = {
    readonly id: string
    /** The small line over the title: the kind of path (build a product, build an agent, get a job). */
    readonly kind: string
    readonly title: string
    /** The done outcome in one statement. */
    readonly done: string
    /** The parts the path strings together, in words. */
    readonly parts: ReadonlyArray<string>
    /** Steps and rough time in one line. */
    readonly meta: string
    /** The learner follows this path now. */
    readonly isCurrent: boolean
}

/** The fixed words of a path card. */
export type OutcomePathCardLabels = {
    /** The badge of the path the learner follows. */
    readonly current: string
    /** The term in front of the done outcome. */
    readonly doneLabel: string
    /** The command that opens the stages and checks. */
    readonly view: string
}

/** A path card. */
type OutcomePathCardProps = {
    readonly path: OutcomePathView
    /** What the learner will be able to do, in one sentence: it opens the card. */
    readonly pitch: string
    readonly labels: OutcomePathCardLabels
    readonly isLoading?: boolean
    readonly onView: (id: string) => void
}

/**
 * One outcome path as a card: its kind, name, what it makes the learner able to do, the done outcome that ends it, the parts it
 * strings together (one line, left out when there is nothing to tell apart) and its size, with the one command that opens its
 * checks and stages, where it is followed.
 */
export const OutcomePathCard = (props: OutcomePathCardProps) => (
    <SurfaceCard
        ariaLabel={props.path.title}
        height="fill"
        {...(props.isLoading === true ? { isLoading: true } : {})}
        actions={
            <Cluster gap="row">
                <Button
                    variant="border"
                    isDisabled={props.isLoading === true}
                    onPress={() => props.onView(props.path.id)}
                >
                    {props.labels.view}
                </Button>
            </Cluster>
        }
    >
        <Stack gap="row">
            <Stack gap="inline">
                <Text role="caption" isLoading={props.isLoading === true}>
                    {props.path.kind}
                </Text>
                <Cluster gap="identity" wrap align="center">
                    <Heading level={2} isLoading={props.isLoading === true}>
                        {props.path.title}
                    </Heading>
                    {props.path.isCurrent ? <Badge state="inProgress">{props.labels.current}</Badge> : null}
                </Cluster>
            </Stack>
            <Text as="p" isLoading={props.isLoading === true}>
                {props.pitch}
            </Text>
            <Text as="p" isLoading={props.isLoading === true}>
                <Text as="span" role="label.item">
                    {`${props.labels.doneLabel}: `}
                </Text>
                {props.path.done}
            </Text>
            {props.path.parts.length === 0 ? null : (
                <Text role="caption" isLoading={props.isLoading === true}>
                    {props.path.parts.join(" · ")}
                </Text>
            )}
            <Text tone="muted" isLoading={props.isLoading === true}>
                {props.path.meta}
            </Text>
        </Stack>
    </SurfaceCard>
)
