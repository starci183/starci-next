import { Section, Text } from "@starci/grammar/common"
import { hubShardGlyph } from "../HubShardGlyph"

/** One thing left for the streak today. */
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
    readonly rows: ReadonlyArray<HubTodayRow>
    readonly emptyLabel: string
    readonly isLoading?: boolean
}

/**
 * The today list: the things left today after the next one, one navigation row each (the part's icon, the title, the part's name as a
 * neutral badge; the row's link draws its chevron), with the count line as the section's caption. The block hides the section when
 * no row is left.
 */
export const HubTodayCard = (props: HubTodayCardProps) => (
    <Section
        kind="list"
        title={props.label}
        headingLevel={2}
        caption={props.summary}
        {...(props.isLoading === true ? { isLoading: true } : {})}
        items={props.rows.map((row) => ({
            id: row.id,
            title: row.title,
            leading: { icon: hubShardGlyph(row.shard) },
            badges: [{ label: row.part, tone: "neutral" }] as const,
            href: row.href,
        }))}
        empty={<Text tone="muted">{props.emptyLabel}</Text>}
    />
)
