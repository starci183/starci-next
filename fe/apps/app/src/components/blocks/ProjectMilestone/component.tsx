import {
    Badge,
    Cluster,
    EmptyNotice,
    Grid,
    Link,
    Page,
    ProgressCircle,
    Section,
    Stack,
    StaticsProvider,
    StatusDot,
    Stepper,
    SurfaceCard,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { ArtImage, areaArt, MissingNotice, SlotView } from "@starci-next/ui"
import {
    slotFrameOf,
    type ConceptCardView,
    type EvidenceRunView,
    type ProjectMilestoneLabels,
    type ProjectMilestoneView,
} from "@/modules/types"
import type {
    ProjectMilestoneBaseProps,
    ProjectMilestoneData,
    ProjectMilestoneTableLabels,
    ProjectMilestoneTallyLabels,
} from "./types"

export type { ProjectMilestoneBaseProps, ProjectMilestoneTableLabels } from "./types"

const blank = (width: number): string => "\u00a0".repeat(width)

/** The fake milestone with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const PROJECT_MILESTONE_PLACEHOLDER: ProjectMilestoneView = {
    title: blank(10),
    projectName: blank(6),
    intro: blank(20),
    stateLabel: blank(6),
    stateTone: "muted",
    runs: [],
    concepts: [1, 2, 3].map((index) => ({
        id: `placeholder-${index}`,
        label: blank(10),
        stateLabel: blank(6),
        stateTone: "muted" as const,
        kindLabel: blank(6),
        proofLine: blank(12),
        lessonHref: "",
        lessonTitle: "",
        where: blank(8),
        comingSoon: false,
        chips: [],
        rejection: undefined,
        aiQuestion: "",
        relearnLabel: "",
        relearnHref: "",
        needsCodeRead: false,
    })),
}

interface BodyProps { readonly props: ProjectMilestoneData; readonly view: ProjectMilestoneView; readonly isLoading: boolean }
interface HeroProps { readonly tally: ProjectMilestoneTallyLabels; readonly staticsBaseUrl: string; readonly view: ProjectMilestoneView }
interface ConceptCardProps { readonly concept: ConceptCardView; readonly labels: ProjectMilestoneLabels; readonly table: ProjectMilestoneTableLabels; readonly href: string; readonly isAllSoon: boolean }
interface CiNoteProps { readonly labels: ProjectMilestoneLabels }

const tallyOf = (concepts: ReadonlyArray<ConceptCardView>) => ({
    proved: concepts.filter((concept) => concept.stateTone === "success").length,
    practising: concepts.filter((concept) => concept.stateTone === "warning").length,
    total: concepts.length,
})

const Hero = (props: HeroProps) => {
    const { tally } = props
    const count = tallyOf(props.view.concepts)
    const todo = count.total - count.proved - count.practising
    const value = count.total === 0 ? 0 : Math.round((count.proved / count.total) * 100)
    const rows = [
        { id: "proved", tone: "success" as const, n: count.proved, label: tally.proved },
        { id: "practising", tone: "warning" as const, n: count.practising, label: tally.practising },
        { id: "todo", tone: "neutral" as const, n: todo, label: tally.todo },
    ]
    return (
        <Grid
            kind="pair"
            leading={
                <Cluster gap="row" wrap>
                    <Stack gap="identity">
                        <ProgressCircle label={tally.ring} value={value} size="lg" />
                        <Text role="figure" tabular>
                            {`${count.proved}/${count.total}`}
                        </Text>
                    </Stack>
                    <Stack gap="inline">
                        {rows.map((row) => (
                            <Cluster key={row.id} gap="identity">
                                <StatusDot tone={row.tone} aria-label={row.label} />
                                <Text>{`${row.n} ${row.label}`}</Text>
                            </Cluster>
                        ))}
                    </Stack>
                </Cluster>
            }
            trailing={
                <StaticsProvider baseUrl={props.staticsBaseUrl}>
                    <ArtImage asset={areaArt("milestone")} base={props.staticsBaseUrl} />
                </StaticsProvider>
            }
        />
    )
}

const currentStepOf = (proved: number, practising: number, length: number): number => {
    if (proved > 0) return length - 1
    return practising > 0 ? Math.min(1, length - 1) : 0
}

const ProofFlow = (props: BodyProps) => {
    const { labels } = props.props
    const count = tallyOf(props.view.concepts)
    const steps = labels.how.map((line, index) => ({ id: `step-${index}`, label: line }))
    const current = currentStepOf(count.proved, count.practising, steps.length)
    return (
        <Section title={labels.howTitle} headingLevel={2} isLoading={props.isLoading}>
            <Stepper label={labels.howTitle} steps={steps} currentStepId={steps[current]?.id ?? ""} />
        </Section>
    )
}

const ConceptCard = (props: ConceptCardProps) => {
    const { concept, labels, table } = props
    const subtitle = [
        props.isAllSoon || !concept.comingSoon ? concept.kindLabel : labels.comingSoon,
        concept.lessonHref === "" ? "" : `${table.columns.lesson}: ${concept.lessonTitle}`,
    ]
        .filter((part) => part !== "")
        .join(" · ")
    return (
        <SurfaceCard
            kind="tile"
            name={concept.label}
            byline={subtitle}
            badge={{ label: concept.stateLabel, tone: concept.stateTone }}
            facts={concept.chips.map((chip) => (chip.mark === "" ? chip.label : `${chip.label} · ${chip.mark}`))}
            wholeAction={{ kind: "link", href: props.href, label: concept.label }}
        />
    )
}

const ConceptsTable = (props: BodyProps) => {
    const { labels, table } = props.props
    const isAllSoon = props.view.concepts.length > 0 && props.view.concepts.every((concept) => concept.comingSoon)
    return (
        <Section
            title={labels.conceptsLabel}
            headingLevel={2}
            count={props.view.concepts.length}
            isLoading={props.isLoading}
            caption={isAllSoon ? `${table.legend} ${labels.comingSoon}` : table.legend}
        >
            {props.view.concepts.length === 0 ? (
                <EmptyNotice message={labels.runsEmpty} mark="none" frame="frameless" />
            ) : (
                <Grid kind="cards" columns={3}>
                    {props.view.concepts.map((concept) => (
                        <ConceptCard
                            key={concept.id}
                            concept={concept}
                            labels={labels}
                            table={table}
                            href={props.props.conceptHrefs[concept.id] ?? ""}
                            isAllSoon={isAllSoon}
                        />
                    ))}
                </Grid>
            )}
        </Section>
    )
}

const runRowOf = (run: EvidenceRunView): ListRowData => ({
    id: run.id,
    title: run.concept,
    description: [run.evidence, run.levelLabel].filter((part) => part !== "").join(" · "),
    badges: [{ label: run.resultLabel, tone: run.resultTone }],
    meta: { text: run.when },
})

const RunsTable = (props: BodyProps) => {
    const { labels } = props.props
    return (
        <Section
            kind="list"
            title={labels.runsLabel}
            headingLevel={2}
            count={props.view.runs.length}
            isLoading={props.isLoading}
            items={props.view.runs.map((run) => runRowOf(run))}
            empty={
                <EmptyNotice
                    message={labels.runsEmpty}
                    description={labels.runsEmptyText}
                    mark="none"
                    frame="frameless"
                />
            }
        />
    )
}

const CiNote = (props: CiNoteProps) => (
    <Section title={props.labels.ciTitle} headingLevel={2}>
        <Stack gap="inline">
            <Text tone="muted">{props.labels.ciText}</Text>
            <Link href={props.labels.ciHref} variant="head">
                {props.labels.ciLink}
            </Link>
        </Stack>
    </Section>
)

/** Draws one milestone of a project: progress ring, proof flow, concepts grid, recent runs, and CI note. */
export const ProjectMilestoneBase = (props: ProjectMilestoneBaseProps) => {
    const { labels, slot } = props.props
    if (props.props.isNotFound || props.props.isLocked) {
        return (
            <Page>
                <MissingNotice
                    message={props.props.isLocked ? labels.lockedTitle : labels.notFound}
                    description={props.props.isLocked ? labels.lockedText : labels.notFoundText}
                    backLabel={labels.back}
                    backHref={labels.backHref}
                    action={
                        props.props.isLocked ? (
                            <Link variant="plain" href={labels.plansHref}>
                                {labels.plans}
                            </Link>
                        ) : null
                    }
                />
            </Page>
        )
    }
    const { isLoading, header } = slotFrameOf<ProjectMilestoneView, PageHeaderContent>(slot, props.props.placeholder, {
        header: (view) => ({
            breadcrumbs: {
                label: labels.crumbTrail,
                items: [
                    { id: "projects", label: labels.crumbRoot, href: labels.crumbRootHref },
                    { id: "project", label: view.projectName, href: labels.backHref },
                    { id: "milestone", label: view.title },
                ],
            },
            title: view.title,
            meta: view.intro,
            status: (
                <Badge isDot tone={view.stateTone}>
                    {view.stateLabel}
                </Badge>
            ),
        }),
        headerFallback: {
            breadcrumbs: { label: labels.crumbTrail, items: [{ id: "projects", label: labels.crumbRoot }] },
            title: labels.crumbRoot,
        },
    })
    return (
        <Page isLoading={isLoading} header={header}>
            <SlotView<ProjectMilestoneView>
                slot={slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                render={(data, loading) => (
                    <Stack gap="region">
                        <Hero tally={props.props.tally} staticsBaseUrl={props.props.staticsBaseUrl} view={data} />
                        <ProofFlow props={props.props} view={data} isLoading={loading} />
                        <ConceptsTable props={props.props} view={data} isLoading={loading} />
                        <RunsTable props={props.props} view={data} isLoading={loading} />
                        <CiNote labels={labels} />
                    </Stack>
                )}
            />
        </Page>
    )
}
