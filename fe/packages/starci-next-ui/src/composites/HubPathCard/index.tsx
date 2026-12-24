import { Section } from "@starci/grammar/common"

/** The active path of the learner, already in words. */
export type HubPathView = {
    readonly title: string
    /** The next steps of the path, each one a short phrase. */
    readonly next: ReadonlyArray<string>
}

/** The fixed words of the learner's own settings. */
export type HubPathLabels = {
    /** The section's name ("Yours"). */
    readonly section: string
    /** The path row's name ("Path"). */
    readonly title: string
    readonly nextLabel: string
    readonly continue: string
    /** The one line of a learner who follows no path yet. */
    readonly emptyBody: string
    readonly choose: string
    /** The goal row's name ("Weekly goal"). */
    readonly goalTitle: string
    /** The command that edits the goal. */
    readonly change: string
}

/** What the settings are given. */
type HubPathCardProps = {
    /** The active path, or undefined when the learner follows none. */
    readonly view: HubPathView | undefined
    readonly labels: HubPathLabels
    /** The weekly goal in words. */
    readonly goalLine: string
    /** Where the picker of goals lives. */
    readonly chooseHref: string
    /** Where the learner continues the active path. */
    readonly continueHref: string
    readonly onGoalChange: () => void
    readonly isLoading?: boolean
}

/** The path's line: its title and next steps, or the invitation to pick one. */
const pathLineOf = (view: HubPathView | undefined, labels: HubPathLabels): string => {
    if (view === undefined) return labels.emptyBody
    return view.next.length === 0 ? view.title : `${view.title}. ${labels.nextLabel}: ${view.next.join(" / ")}`
}

/**
 * The learner's own two values as settings rows: the path they follow (continued, or chosen on its own page) and the weekly goal
 * (edited in a dialog). Both commands are secondary; the page's one primary action belongs to the next thing of today.
 */
export const HubPathCard = (props: HubPathCardProps) => (
    <Section
        kind="list"
        layout="settings"
        title={props.labels.section}
        headingLevel={2}
        empty={null}
        {...(props.isLoading === true ? { isLoading: true } : {})}
        items={[
            {
                id: "path",
                title: props.labels.title,
                description: pathLineOf(props.view, props.labels),
                action:
                    props.view === undefined
                        ? { label: props.labels.choose, href: props.chooseHref, endArrow: true }
                        : { label: props.labels.continue, href: props.continueHref, endArrow: true },
            },
            {
                id: "goal",
                title: props.labels.goalTitle,
                description: props.goalLine,
                action: { label: props.labels.change, press: props.onGoalChange },
            },
        ]}
    />
)
