import { Button, Stack, SurfaceCard, Text } from "@starci/grammar/common"

/** The active path of the learner, already in words. */
export type HubPathView = {
    readonly title: string
    /** The next steps of the path, each one a short phrase. */
    readonly next: ReadonlyArray<string>
}

/** The fixed words of the path card. */
export type HubPathLabels = {
    /** The card's name ("Path"). */
    readonly title: string
    readonly nextLabel: string
    readonly continue: string
    /** The one line of a learner who follows no path yet. */
    readonly emptyBody: string
    readonly choose: string
}

/** What the path card is given. */
type HubPathCardProps = {
    /** The active path, or undefined when the learner follows none. */
    readonly view: HubPathView | undefined
    readonly labels: HubPathLabels
    /** Where the picker of goals lives. */
    readonly chooseHref: string
    /** Where the learner continues the active path. */
    readonly continueHref: string
    readonly isLoading?: boolean
}

/**
 * The small path card of the aside. With an active path: its title, its next steps and a SECONDARY "Continue" (the page's one primary
 * action belongs to the next card). Without one: the one empty line and a secondary "Choose a goal".
 */
export const HubPathCard = (props: HubPathCardProps) => {
    const { view } = props
    const loading = props.isLoading === true ? { isLoading: true as const } : {}
    if (view === undefined) {
        return (
            <SurfaceCard
                label={props.labels.title}
                headingLevel={2}
                actions={
                    <Button variant="border" href={props.chooseHref}>
                        {props.labels.choose}
                    </Button>
                }
                {...loading}
            >
                <Text tone="muted">{props.labels.emptyBody}</Text>
            </SurfaceCard>
        )
    }
    return (
        <SurfaceCard
            label={props.labels.title}
            headingLevel={2}
            actions={
                <Button variant="border" endArrow href={props.continueHref}>
                    {props.labels.continue}
                </Button>
            }
            {...loading}
        >
            <Stack gap="identity">
                <Text role="label.item">{view.title}</Text>
                {view.next.length === 0 ? null : (
                    <Text role="caption">{`${props.labels.nextLabel}: ${view.next.join(" / ")}`}</Text>
                )}
            </Stack>
        </SurfaceCard>
    )
}
