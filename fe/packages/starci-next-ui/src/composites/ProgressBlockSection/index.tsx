import type { ReactNode } from "react"
import { Alert, Link, Meter, Section, Stack, Text, type ListRowData } from "@starci/grammar/common"
import type { ProgressBlockView, ProgressLinkView, ProgressListView, ProgressRowView } from "./types"

export type {
    ProgressActivityEntry,
    ProgressBlockView,
    ProgressFigureView,
    ProgressLabels,
    ProgressLinkView,
    ProgressListView,
    ProgressPageView,
    ProgressRowView,
} from "./types"

interface SectionActionProp {
    readonly action?: ReactNode
}

interface ListSectionProps {
    readonly list: ProgressListView
    readonly hasFigures: boolean
    readonly isLoading: boolean
}

interface FiguresSectionProps {
    readonly figures: NonNullable<ProgressBlockView["figures"]>
    readonly isLoading: boolean
}

interface UnavailableSectionProps {
    readonly title: string
    readonly unavailable: string
    readonly retry: string
    readonly onRetry: () => void
}

/** Props for {@link ProgressBlockSection}. */
interface ProgressBlockSectionProps extends UnavailableSectionProps {
    readonly view: ProgressBlockView | null
    readonly isLoading: boolean
}

const actionOf = (link: ProgressLinkView | undefined): SectionActionProp =>
    link === undefined ? {} : { action: <Link variant="head" href={link.href}>{link.label}</Link> }

const rowOf = (row: ProgressRowView, isLoading: boolean): ListRowData => {
    const { percent, ...data } = row
    if (percent === undefined) return data
    return {
        ...data,
        detail: <Meter label={row.title} isLabelHidden size="sm" value={percent} isLoading={isLoading} />,
    }
}

const ListSection = (props: ListSectionProps) => {
    const rows = {
        kind: "list" as const,
        isLoading: props.isLoading,
        items: props.list.rows.map((row) => rowOf(row, props.isLoading)),
        empty: <Text tone="muted">{props.list.empty}</Text>,
        ...(props.list.caption === undefined ? {} : { caption: props.list.caption }),
    }
    if (props.hasFigures) return <Section {...rows} ariaLabel={props.list.title} />
    return <Section {...rows} title={props.list.title} headingLevel={2} {...actionOf(props.list.link)} />
}

const FiguresSection = (props: FiguresSectionProps) => (
    <Section
        kind="figures"
        title={props.figures.title}
        headingLevel={2}
        isLoading={props.isLoading}
        items={props.figures.items}
        {...actionOf(props.figures.link)}
    />
)

const UnavailableSection = (props: UnavailableSectionProps) => (
    <Section title={props.title} headingLevel={2}>
        <Alert tone="negative" title={props.unavailable} action={{ label: props.retry, onAction: props.onRetry }} />
    </Section>
)

/** Renders one progress domain block (figures and lists), or an unavailable notice with retry. */
export const ProgressBlockSection = (props: ProgressBlockSectionProps) => {
    if (props.view === null) {
        return (
            <UnavailableSection
                title={props.title}
                unavailable={props.unavailable}
                retry={props.retry}
                onRetry={props.onRetry}
            />
        )
    }
    const figures = props.view.figures
    return (
        <Stack gap="section">
            {figures === undefined ? null : <FiguresSection figures={figures} isLoading={props.isLoading} />}
            {props.view.lists.map((list) => (
                <ListSection key={list.id} list={list} hasFigures={figures !== undefined} isLoading={props.isLoading} />
            ))}
        </Stack>
    )
}
