import { Badge, Cluster, Grid, Icon, Meter, Section, Stack, SurfaceCard, Text } from "@starci/grammar/common"
import { hubShardGlyph } from "../HubShardGlyph"

type HubPartViewMeter = { readonly value: number; readonly total: number }

/** One learning part of the hub as it is drawn, every word resolved from the stored read. */
export type HubPartView = {
    readonly id: string
    /** The part's key (it picks the icon). */
    readonly shard: string
    readonly label: string
    /** The part's progress line, or its unavailable words when its source could not be read. */
    readonly progressLabel: string
    /** The stored count behind the line, drawn as a meter only when the part has a total. */
    readonly meter?: HubPartViewMeter
    /** The part already counted toward the streak today. */
    readonly isCountedToday: boolean
    /** The part's numbers could not be read: its line is drawn muted and no meter is drawn. */
    readonly isUnavailable: boolean
    /** Where the part lives; absent for a part that is not open yet. */
    readonly href?: string
}

/** The fixed words of the parts section. */
export type HubPartsLabels = {
    /** The section's name ("Learning parts"). */
    readonly title: string
    /** The words of the success badge of a part that counted today. */
    readonly countedToday: string
}

/** What one part card is given. */
type PartCardProps = {
    readonly part: HubPartView
    readonly labels: HubPartsLabels
    readonly isLoading: boolean
}

/**
 * One part as a compact card: its icon and name (with the success badge when it counted today), its progress line and, when the part
 * has a total, a thin meter of value over total. The whole card leads to the part. An unavailable part keeps its card and says so in
 * its muted line, never with a wrong number.
 */
const PartCard = (props: PartCardProps) => {
    const { part } = props
    return (
        <SurfaceCard
            ariaLabel={part.label}
            height="fill"
            {...(part.href === undefined
                ? {}
                : { wholeAction: { kind: "link" as const, href: part.href, label: part.label } })}
            {...(props.isLoading ? { isLoading: true } : {})}
        >
            <Stack gap="row">
                <Cluster gap="inline" justify="between" align="center">
                    <Cluster gap="identity" align="center">
                        <Icon source={hubShardGlyph(part.shard)} />
                        <Text role="label.item">{part.label}</Text>
                    </Cluster>
                    {part.isCountedToday ? (
                        <Badge tone="success" isDot>
                            {props.labels.countedToday}
                        </Badge>
                    ) : null}
                </Cluster>
                <Text role="caption" tone={part.isUnavailable ? "muted" : "default"}>
                    {part.progressLabel}
                </Text>
                {part.meter === undefined || part.isUnavailable ? null : (
                    <Meter
                        label={`${part.label}: ${part.progressLabel}`}
                        isLabelHidden
                        size="sm"
                        value={part.meter.value}
                        maxValue={part.meter.total}
                        valueLabel={part.progressLabel}
                    />
                )}
            </Stack>
        </SurfaceCard>
    )
}

/** What the parts section is given. */
type HubShardGridProps = {
    readonly parts: ReadonlyArray<HubPartView>
    readonly labels: HubPartsLabels
    readonly isLoading?: boolean
}

/** The learning parts of the hub: one compact card per part in the hub's order, in a balanced card grid (3 then 2 for five parts; one column on a phone). */
export const HubShardGrid = (props: HubShardGridProps) => {
    const isLoading = props.isLoading === true
    return (
        <Section title={props.labels.title} headingLevel={2} {...(isLoading ? { isLoading: true } : {})}>
            <Grid kind="cards" columns="balanced">
                {props.parts.map((part) => (
                    <PartCard key={part.id} part={part} labels={props.labels} isLoading={isLoading} />
                ))}
            </Grid>
        </Section>
    )
}
