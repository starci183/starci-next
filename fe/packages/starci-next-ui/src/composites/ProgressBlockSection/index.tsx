import { DescriptionList, Link, Meter, Section, Stack, Text, type ListRowData } from "@starci/grammar/common"
import type { ProgressBlockView, ProgressFigureView, ProgressListView, ProgressRowView } from "./types"

export type {
    ProgressActivityEntry,
    ProgressBlockView,
    ProgressFigureView,
    ProgressLabels,
    ProgressLinkView,
    ProgressListView,
    ProgressPageView,
    ProgressRowView,
    ProgressWaitingView,
} from "./types"

const rowOf = (row: ProgressRowView, isLoading: boolean): ListRowData => {
    const { percent, ...data } = row
    if (percent === undefined) return data
    return {
        ...data,
        detail: <Meter label={row.title} isLabelHidden size="sm" value={percent} isLoading={isLoading} />,
    }
}

/** One figure as a line of facts: the value with its unit, then what it says about the value. */
const factOf = (figure: ProgressFigureView) => ({
    id: figure.id,
    term: figure.term,
    description: [`${figure.value}${figure.unit ?? ""}`, figure.meta].filter(Boolean).join(" · "),
})

/** What one list of a domain is given. */
type ListBlockProps = { readonly list: ProgressListView; readonly isLoading: boolean }

const ListBlock = (props: ListBlockProps) => (
    <Section
        kind="list"
        ariaLabel={props.list.title}
        isLoading={props.isLoading}
        items={props.list.rows.map((row) => rowOf(row, props.isLoading))}
        empty={<Text tone="muted">{props.list.empty}</Text>}
        {...(props.list.caption === undefined ? {} : { caption: props.list.caption })}
    />
)

/** Props for {@link ProgressBlockSection}. */
interface ProgressBlockSectionProps {
    readonly view: ProgressBlockView
    readonly isLoading: boolean
}

/**
 * The body of one progress domain (its figures as facts, its lists and the way into the domain), drawn inside the closed row that
 * names it, so it carries no title of its own.
 */
export const ProgressBlockSection = (props: ProgressBlockSectionProps) => {
    const figures = props.view.figures
    const link = figures?.link ?? props.view.lists[0]?.link
    return (
        <Stack gap="section">
            {figures === undefined ? null : (
                <Section ariaLabel={figures.title} isLoading={props.isLoading}>
                    <DescriptionList items={figures.items.map((figure) => factOf(figure))} isLoading={props.isLoading} />
                </Section>
            )}
            {props.view.lists.map((list) => (
                <ListBlock key={list.id} list={list} isLoading={props.isLoading} />
            ))}
            {link === undefined ? null : (
                <Link variant="head" href={link.href}>
                    {link.label}
                </Link>
            )}
        </Stack>
    )
}
