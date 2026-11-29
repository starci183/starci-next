import { Section, SurfaceCard, Text } from "@starci/grammar/common"
import { hubShardGlyph } from "../HubShardGlyph"

/** The one thing the learner does next: the first item of today, every word resolved. */
export type HubNextView = {
    readonly title: string
    /** The learning part it belongs to, by its key (it picks the icon). */
    readonly shard: string
    /** The progress line of that part, when the part has one. */
    readonly caption?: string
    /** Where the learner does it. */
    readonly href: string
}

/** The fixed words of the next card. */
export type HubNextLabels = {
    /** The section's name ("Next"). */
    readonly title: string
    /** The one primary command ("Continue"). */
    readonly continue: string
    /** The line drawn in place of the card when nothing is left today. */
    readonly done: string
}

/** What the next card is given. */
type HubNextCardProps = {
    /** The next thing, or undefined when today is already done. */
    readonly view: HubNextView | undefined
    readonly labels: HubNextLabels
    readonly isLoading?: boolean
}

/** What the tile of the next thing is given. */
type NextTileProps = {
    readonly view: HubNextView
    readonly labels: HubNextLabels
    readonly isLoading: boolean
}

/** The next thing as ONE tile: its part's icon, its title, the part's progress line and the page's ONE primary command. */
const NextTile = (props: NextTileProps) => (
    <SurfaceCard
        kind="tile"
        headingLevel={3}
        mark={{ icon: hubShardGlyph(props.view.shard) }}
        name={props.view.title}
        {...(props.view.caption === undefined ? {} : { description: props.view.caption })}
        action={{ label: props.labels.continue, variant: "primary", href: props.view.href }}
        {...(props.isLoading ? { isLoading: true } : {})}
    />
)

/** The body of the section: the tile of the next thing, or the one muted line that today is done (no command, so no invented work). */
const NextBody = (props: HubNextCardProps) => {
    if (props.view === undefined) return <Text tone="muted">{props.labels.done}</Text>
    return <NextTile view={props.view} labels={props.labels} isLoading={props.isLoading === true} />
}

/**
 * The "next" section of the hub: the first thing left today drawn prominently as ONE tile, the page's one primary action. When
 * nothing is left today the section says so in one muted line and offers no command.
 */
export const HubNextCard = (props: HubNextCardProps) => (
    <Section title={props.labels.title} headingLevel={2} {...(props.isLoading === true ? { isLoading: true } : {})}>
        <NextBody {...props} />
    </Section>
)
