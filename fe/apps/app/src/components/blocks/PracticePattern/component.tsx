import {
    Badge,
    Button,
    Cluster,
    EmptyNotice,
    Grid,
    Page,
    Progress,
    Section,
    Stack,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

interface PracticeProblemItem {
    readonly id: string
    readonly position: number
    readonly title: string
    readonly difficulty: string
    readonly difficultyTone: "success" | "warning" | "danger" | "neutral"
    readonly tags: ReadonlyArray<string>
    readonly status: string
    readonly statusTone: "success" | "warning" | "muted"
    readonly href: string
}

interface PracticeNextPatternView {
    readonly position: number
    readonly title: string
    readonly description: string
    readonly href: string
}

interface PracticePatternLabels {
    readonly breadcrumbs: string
    readonly catalog: string
    readonly introTitle: string
    readonly listTitle: string
    readonly listLabel: string
    readonly progressTitle: string
    readonly progressLabel: string
    readonly nextTitle: string
    readonly emptyTitle: string
    readonly emptyText: string
    readonly emptyAction: string
    readonly catalogHref: string
}

interface PracticePatternHeaderAction {
    readonly label: string
    readonly href: string
}

interface PracticePatternHeader {
    readonly title: string
    readonly meta: string
    readonly action: PracticePatternHeaderAction | null
    readonly crumb: string
}

interface PracticePatternProgress {
    readonly percent: number
    readonly text: string
}

interface PracticePatternData {
    readonly header: PracticePatternHeader
    readonly slot: DataSlot<ReadonlyArray<PracticeProblemItem>>
    readonly placeholder: ReadonlyArray<PracticeProblemItem>
    readonly slotLabels: SlotLabels
    readonly errorDescription: string
    readonly labels: PracticePatternLabels
    readonly intro: string
    readonly progress: PracticePatternProgress
    readonly nextPattern: PracticeNextPatternView | null
}

interface PracticePatternHandlers {
    readonly retry: () => void
}

/** Props for {@link PracticePatternBase}: the resolved screen of one pattern. */
export interface PracticePatternBaseProps {
    readonly props: PracticePatternData
    readonly on: PracticePatternHandlers
}

interface ProblemListProps {
    readonly rows: ReadonlyArray<PracticeProblemItem>
    readonly labels: PracticePatternLabels
    readonly isLoading: boolean
}

interface RailProps {
    readonly screen: PracticePatternData
    readonly isLoading: boolean
}

const rowOf = (item: PracticeProblemItem): ListRowData => ({
    id: item.id,
    title: item.title,
    leading: { position: item.position },
    href: item.href,
    badges: [{ label: item.status, tone: item.statusTone, isDot: true }],
    description: (
        <Cluster gap="inline" wrap align="center">
            <Badge isDot tone={item.difficultyTone}>
                {item.difficulty}
            </Badge>
            {item.tags.map((tag) => (
                <Text key={tag} role="caption">
                    {tag}
                </Text>
            ))}
        </Cluster>
    ),
})

const ProblemList = (props: ProblemListProps) => (
    <Section
        kind="list"
        title={props.labels.listTitle}
        headingLevel={2}
        count={props.rows.length}
        isLoading={props.isLoading}
        items={props.rows.map((item) => rowOf(item))}
        empty={
            <EmptyNotice
                message={props.labels.emptyTitle}
                description={props.labels.emptyText}
                actionLabel={props.labels.emptyAction}
                actionHref={props.labels.catalogHref}
                frame="frameless"
            />
        }
    />
)

const Rail = (props: RailProps) => {
    const { labels, progress, nextPattern } = props.screen
    return (
        <Stack gap="region">
            <Section title={labels.progressTitle} headingLevel={2} isLoading={props.isLoading}>
                <Stack gap="inline">
                    <Progress label={labels.progressLabel} value={progress.percent} valueText={progress.text} />
                    <Text tone="muted" isLoading={props.isLoading}>
                        {progress.text}
                    </Text>
                </Stack>
            </Section>
            {nextPattern === null ? null : (
                <Section
                    kind="list"
                    title={labels.nextTitle}
                    headingLevel={2}
                    isLoading={props.isLoading}
                    items={[
                        {
                            id: "next-pattern",
                            title: nextPattern.title,
                            description: nextPattern.description,
                            leading: { position: nextPattern.position },
                            href: nextPattern.href,
                        },
                    ]}
                    empty={nextPattern.title}
                />
            )}
        </Stack>
    )
}

/** Draws one pattern: header with accepted count, intro, problem list, and progress rail. */
export const PracticePatternBase = (props: PracticePatternBaseProps) => {
    const { header, labels, intro } = props.props
    const pageHeader: PageHeaderContent = {
        title: header.title,
        titleScale: "standard",
        meta: header.meta,
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [
                { id: "practice", label: header.crumb, href: labels.catalogHref },
                { id: "pattern", label: header.title },
            ],
        },
        ...(header.action === null
            ? {}
            : {
                  actions: (
                      <Button variant="primary" href={header.action.href}>
                          {header.action.label}
                      </Button>
                  ),
              }),
    }
    const fallback: PageHeaderContent = {
        title: header.title,
        titleScale: "standard",
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [{ id: "practice", label: header.crumb, href: labels.catalogHref }],
        },
    }
    const { isLoading, header: resolvedHeader } = slotFrameOf(props.props.slot, props.props.placeholder, {
        header: () => pageHeader,
        headerFallback: fallback,
    })
    return (
        <Page header={resolvedHeader} isLoading={isLoading}>
            <SlotView<ReadonlyArray<PracticeProblemItem>>
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                errorDescription={props.props.errorDescription}
                onRetry={props.on.retry}
                render={(rows, loading) => (
                    <Grid
                        kind="main-rail"
                        primary={
                            <Stack gap="region">
                                {intro === "" ? null : (
                                    <Section title={labels.introTitle} headingLevel={2} isLoading={loading}>
                                        <Text as="p">{intro}</Text>
                                    </Section>
                                )}
                                <ProblemList rows={rows} labels={labels} isLoading={loading} />
                            </Stack>
                        }
                        rail={<Rail screen={props.props} isLoading={loading} />}
                    />
                )}
            />
        </Page>
    )
}
