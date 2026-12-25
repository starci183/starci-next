import {
    Accordion,
    Button,
    EmptyNotice,
    Page,
    Progress,
    SearchField,
    Section,
    Stack,
    Tabs,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { PracticeGlyph, SlotView } from "@starci-next/ui"
import {
    slotFrameOf,
    type PracticeCatalogBaseProps,
    type PracticeCatalogHeaderAction,
    type PracticePatternItemView,
} from "@/modules/types"

interface PieceProps {
    readonly screen: PracticeCatalogBaseProps
    readonly isLoading: boolean
}

interface PatternListProps extends PieceProps {
    readonly rows: ReadonlyArray<PracticePatternItemView>
}

interface HeaderActionProps {
    readonly action: PracticeCatalogHeaderAction
    /** True while the unfinished problem holds the page's one primary: the header command steps back. */
    readonly isSecondary: boolean
}

interface FirstVisitProps {
    readonly title: string
    readonly text: string
}

/** One pattern as its row. Before the first accepted answer every bar would be empty, so the row draws none. */
const rowOf = (item: PracticePatternItemView, isLoading: boolean, isFirstVisit: boolean): ListRowData => ({
    id: item.id,
    title: item.title,
    description: item.description,
    leading: { position: item.position },
    href: item.href,
    ...(item.progress === undefined ? {} : { badges: [item.progress] }),
    ...(isFirstVisit
        ? {}
        : {
              detail: (
                  <Progress
                      label={item.description}
                      steps={{ total: item.problemCount, completed: item.acceptedCount }}
                      isLoading={isLoading}
                  />
              ),
          }),
})

const HeaderAction = (props: HeaderActionProps) =>
    "href" in props.action ? (
        <Button variant={props.isSecondary ? "border" : "primary"} href={props.action.href} endArrow>
            {props.action.label}
        </Button>
    ) : null

const FirstVisit = (props: FirstVisitProps) => (
    <Section title={props.title} headingLevel={2}>
        <Text tone="muted">{props.text}</Text>
    </Section>
)

const PatternList = (props: PatternListProps) => {
    const { labels, query, filter, filterOptions, isFirstVisit } = props.screen.props
    const { on } = props.screen
    return (
        <Section
            kind="list"
            title={labels.listTitle}
            headingLevel={2}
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
                    {isFirstVisit ? null : (
                        <Tabs
                            kind="filter"
                            label={labels.filterLabel}
                            items={filterOptions.map((each) => ({
                                id: each.value,
                                label: each.label,
                                count: each.count,
                            }))}
                            selectedKey={filter}
                            onSelect={on.setFilter}
                        />
                    )}
                </>
            }
            items={props.rows.map((row) => rowOf(row, props.isLoading, isFirstVisit))}
            empty={
                <EmptyNotice
                    message={labels.noMatchTitle}
                    actionLabel={labels.clearFilters}
                    actionVariant="border"
                    onAction={on.clearFilters}
                    mark="none"
                    frame="frameless"
                />
            }
        />
    )
}

/** The problem left unfinished waits on the learner: first on the page, with the one primary. */
const Resume = (props: PieceProps) => {
    const { labels, resume } = props.screen.props
    if (resume === null) return null
    return (
        <Section
            kind="list"
            layout="settings"
            title={labels.resumeTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={[
                {
                    id: "resume",
                    title: resume.title,
                    description: resume.description,
                    action: { label: labels.resumeAction, variant: "primary", href: resume.href, endArrow: true },
                },
            ]}
            empty={null}
        />
    )
}

/** What is only consulted: what readiness means and how answers are judged, closed, each row saying its answer; the accepted count stays in the head. */
const About = (props: Pick<PieceProps, "screen">) => {
    const { labels } = props.screen.props
    return (
        <Accordion
            label={labels.aboutLabel}
            headingLevel={2}
            items={[
                {
                    id: "readiness",
                    title: labels.readinessTitle,
                    summary: labels.readinessSummary,
                    content: <Text>{labels.readinessText}</Text>,
                },
                {
                    id: "grading",
                    title: labels.gradingTitle,
                    summary: labels.gradingSummary,
                    content: (
                        <Stack gap="inline">
                            {labels.grading.map((line) => (
                                <Text key={line}>{line}</Text>
                            ))}
                        </Stack>
                    ),
                },
            ]}
        />
    )
}

/** The read failed: the whole page says it once, under the title. */
const Unread = (props: PracticeCatalogBaseProps) => {
    const { slot, slotLabels, errorDescription } = props.props
    const reason = "isError" in slot ? slot.reason : undefined
    const retry = { actionLabel: slotLabels.retry, actionVariant: "border" as const, onAction: props.on.retry }
    return (
        <EmptyNotice
            scope="page"
            isError
            {...(reason === undefined ? {} : { reason })}
            message={slotLabels.error}
            description={errorDescription}
            {...(reason === "missing" ? {} : retry)}
        />
    )
}

/** Draws Practice code in one reading column: the unfinished problem, the patterns with search and filters, then what is consulted. */
export const PracticeCatalogBase = (props: PracticeCatalogBaseProps) => {
    const { header, labels, isFirstVisit, resume } = props.props
    const { slot, placeholder, slotLabels } = props.props
    const { isLoading } = slotFrameOf(slot, placeholder)
    const renderBody = (rows: ReadonlyArray<PracticePatternItemView>, loading: boolean) => (
        <Stack gap="region">
            {isFirstVisit ? <FirstVisit title={labels.firstTitle} text={labels.firstText} /> : null}
            <Resume screen={props} isLoading={loading} />
            <PatternList screen={props} isLoading={loading} rows={rows} />
            <About screen={props} />
        </Stack>
    )
    return (
        <Page
            measure="reading"
            isLoading={isLoading}
            header={{
                title: header.title,
                titleScale: "standard",
                breadcrumbs: "root",
                meta: header.meta === "" ? undefined : header.meta,
                ...(header.action === null
                    ? {}
                    : { actions: <HeaderAction action={header.action} isSecondary={resume !== null} /> }),
            }}
        >
            {"isError" in slot ? (
                <Unread props={props.props} on={props.on} />
            ) : (
                <SlotView
                    labels={slotLabels}
                    placeholder={placeholder}
                    slot={slot}
                    emptyIconSource={PracticeGlyph}
                    emptyScope="page"
                    emptyDescription={labels.emptyText}
                    emptyAction={{ label: labels.emptyAction, href: labels.emptyHref }}
                    render={renderBody}
                />
            )}
        </Page>
    )
}
