import { EmptyNotice, Section, Stack } from "@starci/grammar/common"
import { IncidentsGlyph } from "../../leaves/Icon"

/** One lesson row of the incident list, already in words. */
export type IncidentRowView = {
    readonly id: string
    readonly title: string
    /** The line under the title (the minutes and the difficulty of the lesson). */
    readonly description: string
    /** The status words (the incident is open, or coming soon); not drawn while only written incidents are listed. */
    readonly badge: string
    readonly badgeTone: "success"
    /** Where an authored incident opens; empty while it is coming soon (the row then links nowhere). */
    readonly href: string
    /** The words of the row action; used only with a destination. */
    readonly cta: string
}

/** The lessons of one topic. */
export type IncidentGroupView = {
    readonly id: string
    readonly label: string
    readonly rows: ReadonlyArray<IncidentRowView>
}

/** The words and the way on of a page with nothing to list. */
export type IncidentNone = {
    readonly message: string
    readonly description?: string
    readonly actionLabel: string
    readonly actionHref: string
}

/** The incident list grouped by topic. */
type IncidentGroupsProps = {
    readonly groups: ReadonlyArray<IncidentGroupView>
    /** The line of a topic's list with no row. */
    readonly emptyLabel: string
    /** What the whole page says when there is no group: nothing listed or nothing written yet, and the way on. */
    readonly none: IncidentNone
    readonly isLoading?: boolean
}

/**
 * The incident list: one flat list per topic, each row a lesson with a written incident and the command that opens it. With no group
 * the page is empty: the subject's icon on the ground and the one way on.
 */
export const IncidentGroups = (props: IncidentGroupsProps) =>
    props.groups.length === 0 ? (
        <EmptyNotice scope="page" media={{ icon: IncidentsGlyph }} {...props.none} actionEndArrow />
    ) : (
        <Stack gap="region">
            {props.groups.map((group) => (
                <Section
                    key={group.id}
                    kind="list"
                    title={group.label}
                    count={group.rows.length}
                    empty={props.emptyLabel}
                    {...(props.isLoading === true ? { isLoading: true } : {})}
                    items={group.rows.map((row) => ({
                        id: row.id,
                        title: row.title,
                        description: row.description,
                        href: row.href,
                        action: { label: row.cta, href: row.href },
                    }))}
                    headingLevel={2}
                />
            ))}
        </Stack>
    )
