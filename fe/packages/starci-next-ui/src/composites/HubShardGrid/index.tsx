import { Meter, Section, type ListRowData } from "@starci/grammar/common"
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
    /** The part's numbers could not be read: no meter is drawn and the row offers to read again. */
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
    /** The command that reads a part's numbers again. */
    readonly retry: string
    /** The line of a hub with no part. */
    readonly empty: string
}

/** What the parts section is given. */
type HubShardGridProps = {
    readonly parts: ReadonlyArray<HubPartView>
    readonly labels: HubPartsLabels
    readonly onRetry: () => void
    readonly isLoading?: boolean
}

/** One part as a row: its icon and name, its progress line and, when the part has a total, a thin meter of value over total. */
const rowOf = (part: HubPartView, props: HubShardGridProps): ListRowData => ({
    id: part.id,
    title: part.label,
    description: part.progressLabel,
    leading: { icon: hubShardGlyph(part.shard) },
    ...(part.isCountedToday ? { badges: [{ label: props.labels.countedToday, state: "done" }] as const } : {}),
    ...(part.href === undefined ? {} : { href: part.href }),
    ...(part.isUnavailable ? { action: { label: props.labels.retry, press: props.onRetry } } : {}),
    ...(part.meter === undefined || part.isUnavailable
        ? {}
        : {
              detail: (
                  <Meter
                      label={`${part.label}: ${part.progressLabel}`}
                      isLabelHidden
                      size="sm"
                      value={part.meter.value}
                      maxValue={part.meter.total}
                      valueLabel={part.progressLabel}
                      {...(props.isLoading === true ? { isLoading: true } : {})}
                  />
              ),
          }),
})

/** The learning parts of the hub: one row per part in the hub's order, each leading to its part. */
export const HubShardGrid = (props: HubShardGridProps) => (
    <Section
        kind="list"
        title={props.labels.title}
        headingLevel={2}
        {...(props.isLoading === true ? { isLoading: true } : {})}
        items={props.parts.map((part) => rowOf(part, props))}
        empty={props.labels.empty}
    />
)
