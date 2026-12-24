import { EmptyNotice, Section, type ListRowData } from "@starci/grammar/common"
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

/** The fixed words of the next thing. */
export type HubNextLabels = {
    /** The one primary command ("Continue"). */
    readonly continue: string
    /** The line drawn in place of the list when nothing is left today. */
    readonly done: string
}

/** One thing left for the streak today, after the next one. */
export type HubTodayRow = {
    readonly id: string
    readonly title: string
    /** The learning part it belongs to, by its key (it picks the icon). */
    readonly shard: string
    /** The learning part it belongs to, in words (drawn as the row's badge). */
    readonly part: string
    readonly href: string
}

/** What the today list is given. */
type HubTodayCardProps = {
    readonly label: string
    /** The muted line under the list: how many things are left to keep the streak. */
    readonly summary: string
    /** The first thing left today, or undefined when today is already done. */
    readonly next: HubNextView | undefined
    readonly rows: ReadonlyArray<HubTodayRow>
    readonly labels: HubNextLabels
    readonly isLoading?: boolean
}

/** The next thing as the first row: it carries the page's ONE primary command. */
const nextRowOf = (next: HubNextView, labels: HubNextLabels): ListRowData => ({
    id: "next",
    title: next.title,
    ...(next.caption === undefined ? {} : { description: next.caption }),
    leading: { icon: hubShardGlyph(next.shard) },
    action: { label: labels.continue, variant: "primary", href: next.href },
})

/** Every row of today: the next thing first, then the others as links. */
const rowsOf = (props: HubTodayCardProps): ReadonlyArray<ListRowData> => [
    ...(props.next === undefined ? [] : [nextRowOf(props.next, props.labels)]),
    ...props.rows.map((row): ListRowData => ({
        id: row.id,
        title: row.title,
        leading: { icon: hubShardGlyph(row.shard) },
        description: row.part,
        href: row.href,
    })),
]

/**
 * The one list of today: the next thing first with the page's primary command, then the other things left, one navigation row each,
 * with the count line as the caption. When nothing is left, the all-clear line stands in its place and offers no command.
 */
export const HubTodayCard = (props: HubTodayCardProps) => (
    <Section
        kind="list"
        title={props.label}
        headingLevel={2}
        {...(props.next === undefined ? {} : { caption: props.summary })}
        {...(props.isLoading === true ? { isLoading: true } : {})}
        items={rowsOf(props)}
        empty={<EmptyNotice isAllClear message={props.labels.done} />}
    />
)
