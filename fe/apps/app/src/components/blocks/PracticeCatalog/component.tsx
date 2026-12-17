import {
    Button,
    EmptyNotice,
    Grid,
    Meter,
    Page,
    SearchField,
    Section,
    Stack,
    Tabs,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

interface PracticePatternItemView {
    readonly id: string
    readonly title: string
    readonly position: number
    readonly description: string
    readonly percent: number
    readonly href: string
}

interface PracticeReadinessView {
    readonly accepted: number
    readonly total: number
}

interface PracticeResumeView {
    readonly title: string
    readonly description: string
    readonly href: string
}

interface PracticeCatalogLabels {
    readonly listTitle: string
    readonly listCaption: string
    readonly listLabel: string
    readonly searchLabel: string
    readonly searchPlaceholder: string
    readonly filterLabel: string
    readonly noMatchTitle: string
    readonly noMatchText: string
    readonly clearFilters: string
    readonly readinessTitle: string
    readonly readinessUnit: string
    readonly readinessText: string
    readonly resumeTitle: string
    readonly resumeAction: string
    readonly gradingTitle: string
    readonly grading: ReadonlyArray<string>
    readonly firstTitle: string
    readonly firstText: string
    readonly errorTitle: string
}

interface PracticeCatalogLinkAction {
    readonly label: string
    readonly href: string
}

interface PracticeCatalogRetryAction {
    readonly label: string
    readonly retry: true
}

type PracticeCatalogHeaderAction = PracticeCatalogLinkAction | PracticeCatalogRetryAction

interface PracticeCatalogHeader {
    readonly title: string
    readonly meta: string
    readonly action: PracticeCatalogHeaderAction | null
}

interface PracticeCatalogFilterOption {
    readonly value: string
    readonly label: string
    readonly count: number
}

interface PracticeCatalogData {
    readonly header: PracticeCatalogHeader
    readonly slot: DataSlot<ReadonlyArray<PracticePatternItemView>>
    readonly placeholder: ReadonlyArray<PracticePatternItemView>
    readonly slotLabels: SlotLabels
    readonly errorDescription: string
    readonly labels: PracticeCatalogLabels
    readonly readiness: PracticeReadinessView
    readonly resume: PracticeResumeView | null
    readonly isFirstVisit: boolean
    readonly query: string
    readonly filter: "all" | "doing" | "new" | "done"
    readonly filterOptions: ReadonlyArray<PracticeCatalogFilterOption>
}

interface PracticeCatalogHandlers {
    readonly retry: () => void
    readonly setQuery: (value: string) => void
    readonly setFilter: (value: string) => void
    readonly clearFilters: () => void
}

/** Props for {@link PracticeCatalogBase}: the resolved screen of the catalog. */
export interface PracticeCatalogBaseProps {
    readonly props: PracticeCatalogData
    readonly on: PracticeCatalogHandlers
}

interface PieceProps {
    readonly screen: PracticeCatalogBaseProps
    readonly isLoading: boolean
}

interface PatternListProps extends PieceProps {
    readonly rows: ReadonlyArray<PracticePatternItemView>
}

interface HeaderActionProps {
    readonly action: PracticeCatalogHeaderAction
}

interface FirstVisitProps {
    readonly title: string
    readonly text: string
}

const rowOf = (item: PracticePatternItemView, isLoading: boolean): ListRowData => ({
    id: item.id,
    title: item.title,
    description: item.description,
    leading: { position: item.position },
    href: item.href,
    detail: <Meter label={item.description} isLabelHidden size="sm" value={item.percent} isLoading={isLoading} />,
})

const HeaderAction = (props: HeaderActionProps) =>
    "href" in props.action ? (
        <Button variant="primary" href={props.action.href}>
            {props.action.label}
        </Button>
    ) : null

const FirstVisit = (props: FirstVisitProps) => (
    <Section title={props.title} headingLevel={2}>
        <Text tone="muted">{props.text}</Text>
    </Section>
)

const PatternList = (props: PatternListProps) => {
    const { labels, query, filter, filterOptions } = props.screen.props
    const { on } = props.screen
    return (
        <Section
            kind="list"
            title={labels.listTitle}
            headingLevel={2}
            count={props.rows.length}
            {...(props.rows.length === 0 ? {} : { caption: labels.listCaption })}
            isLoading={props.isLoading}
            filter={
                <>
                    <SearchField
                        label={labels.searchLabel}
                        isLabelHidden
                        placeholder={labels.searchPlaceholder}
                        value={query}
                        onValueChange={on.setQuery}
                        onClear={() => on.setQuery("")}
                        clearLabel={labels.clearFilters}
                        isLoading={props.isLoading}
                    />
                    <Tabs
                        kind="filter"
                        label={labels.filterLabel}
                        items={filterOptions.map((each) => ({ id: each.value, label: each.label, count: each.count }))}
                        selectedKey={filter}
                        onSelect={on.setFilter}
                    />
                </>
            }
            items={props.rows.map((row) => rowOf(row, props.isLoading))}
            empty={
                <EmptyNotice
                    message={labels.noMatchTitle}
                    description={labels.noMatchText}
                    actionLabel={labels.clearFilters}
                    onAction={on.clearFilters}
                    mark="none"
                    frame="frameless"
                />
            }
        />
    )
}

const Rail = (props: PieceProps) => {
    const { labels, readiness, resume } = props.screen.props
    return (
        <Stack gap="region">
            <Section title={labels.readinessTitle} headingLevel={2} isLoading={props.isLoading}>
                <Stack gap="inline">
                    <Text role="figure" isStrong tabular isLoading={props.isLoading}>
                        {`${readiness.accepted}`}
                    </Text>
                    <Text isLoading={props.isLoading}>{labels.readinessUnit}</Text>
                    <Text tone="muted" isLoading={props.isLoading}>
                        {labels.readinessText}
                    </Text>
                </Stack>
            </Section>
            {resume === null ? null : (
                <Section
                    kind="list"
                    title={labels.resumeTitle}
                    headingLevel={2}
                    isLoading={props.isLoading}
                    items={[
                        {
                            id: "resume",
                            title: resume.title,
                            description: resume.description,
                            action: { label: labels.resumeAction, href: resume.href, endArrow: true },
                            actionPlacement: "below",
                        },
                    ]}
                    empty={resume.title}
                />
            )}
            <Section title={labels.gradingTitle} headingLevel={2} isLoading={props.isLoading}>
                <Stack gap="inline">
                    {labels.grading.map((line) => (
                        <Text key={line} tone="muted">
                            {line}
                        </Text>
                    ))}
                </Stack>
            </Section>
        </Stack>
    )
}

/** Draws Practice code: header with primary command, pattern list with search/filters, and readiness rail. */
export const PracticeCatalogBase = (props: PracticeCatalogBaseProps) => {
    const { header, labels, isFirstVisit } = props.props
    const { slot, placeholder, slotLabels, errorDescription } = props.props
    const { isLoading } = slotFrameOf(slot, placeholder)
    const renderBody = (rows: ReadonlyArray<PracticePatternItemView>, loading: boolean) => (
        <Grid
            kind="main-rail"
            primary={
                <Stack gap="region">
                    {isFirstVisit ? <FirstVisit title={labels.firstTitle} text={labels.firstText} /> : null}
                    <PatternList screen={props} isLoading={loading} rows={rows} />
                </Stack>
            }
            rail={<Rail screen={props} isLoading={loading} />}
        />
    )
    return (
        <Page
            isLoading={isLoading}
            header={{
                title: header.title,
                titleScale: "standard",
                breadcrumbs: "root",
                meta: header.meta,
                ...(header.action === null ? {} : { actions: <HeaderAction action={header.action} /> }),
            }}
        >
            <SlotView
                labels={slotLabels}
                placeholder={placeholder}
                slot={slot}
                errorDescription={errorDescription}
                onRetry={props.on.retry}
                render={renderBody}
            />
        </Page>
    )
}
