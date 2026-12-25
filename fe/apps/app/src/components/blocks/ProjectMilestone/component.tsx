import {
    Accordion,
    Alert,
    DataTable,
    DescriptionList,
    EmptyNotice,
    Link,
    Page,
    Section,
    Stack,
    Stepper,
    Text,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { MilestoneConceptCell, ProjectsGlyph, SlotView, StateMark } from "@starci-next/ui"
import {
    slotFrameOf,
    type ConceptCardView,
    type ProjectMilestoneBaseProps,
    type ProjectMilestoneData,
    type ProjectMilestoneView,
} from "@/modules/types"

export type { ProjectMilestoneBaseProps } from "@/modules/types"

/** What every part of the page reads: the block data and the milestone, settled or fake. */
interface PartProps {
    readonly props: ProjectMilestoneData
    readonly view: ProjectMilestoneView
}

/** A part that draws its own skeleton. */
interface BodyProps extends PartProps {
    readonly isLoading: boolean
}

const currentStepOf = (proved: number, practising: number, length: number): number => {
    if (proved > 0) return length - 1
    return practising > 0 ? Math.min(1, length - 1) : 0
}

/** How a concept gets proved, as ordered steps with where the learner stands, and what a signed CI run is. */
const ProofFlow = (props: PartProps) => {
    const { labels } = props.props
    const proved = props.view.concepts.filter((concept) => concept.runState === "done").length
    const practising = props.view.concepts.filter((concept) => concept.runState === "inProgress").length
    const steps = labels.how.map((line, index) => ({ id: `step-${index}`, label: line }))
    const current = currentStepOf(proved, practising, steps.length)
    return (
        <Stack gap="inline" align="start">
            <Stepper
                label={labels.howTitle}
                orientation="vertical"
                steps={steps}
                currentStepId={steps[current]?.id ?? ""}
            />
            <Text tone="muted">{labels.ciText}</Text>
            <Link href={labels.ciHref} variant="head">
                {labels.ciLink}
            </Link>
        </Stack>
    )
}

/**
 * The one chip of a concept: its failed result before anything else, then where it stands. Nothing ran yet is no state, so it
 * has no chip: the row says it in its muted line.
 */
const conceptBadgeOf = (concept: ConceptCardView, failingChip: string) => {
    if (concept.rejection !== undefined && concept.runState !== "done")
        return { label: failingChip, state: "error" as const }
    return concept.runState === undefined ? undefined : { label: concept.stateLabel, state: concept.runState }
}

/** One concept in the words of the table's columns. */
const conceptCellOf = (concept: ConceptCardView, data: ProjectMilestoneData, isAllSoon: boolean) => ({
    label: concept.label,
    kindLabel: concept.kindLabel,
    lesson: concept.lessonHref === "" ? data.table.noLesson : concept.lessonTitle,
    evidence: concept.chips.map((chip) => ({
        id: chip.label,
        text: `${chip.label}: ${(chip.mark === "" ? chip.state : chip.mark).toLocaleLowerCase("vi")}`,
    })),
    stateLabel: concept.stateLabel,
    badge: conceptBadgeOf(concept, data.table.failingChip),
    soonNote: !isAllSoon && concept.comingSoon ? data.labels.comingSoon : "",
})

/** The concepts of the milestone, one row each; the whole row leads into its proof. */
const Concepts = (props: BodyProps) => {
    const { labels, table, conceptHrefs } = props.props
    const isAllSoon = props.view.concepts.length > 0 && props.view.concepts.every((concept) => concept.comingSoon)
    // With nothing run the how-to stands open below and tells both states, so the legend is not said twice.
    const legend = props.view.runs.length === 0 ? "" : table.legend
    const caption = [legend, isAllSoon ? labels.comingSoon : ""].filter((part) => part !== "").join(" ")
    const rows = props.view.concepts.map((concept) => {
        const href = conceptHrefs[concept.id] ?? ""
        return { id: concept.id, concept, ...(href === "" ? {} : { href }) }
    })
    return (
        <Section
            title={labels.conceptsLabel}
            headingLevel={2}
            count={props.view.concepts.length}
            isLoading={props.isLoading}
            {...(caption === "" ? {} : { caption })}
        >
            <DataTable<(typeof rows)[number]>
                label={labels.conceptsLabel}
                phone="list"
                isLoading={props.isLoading}
                rows={rows}
                emptyContent={<EmptyNotice message={table.conceptsEmpty} mark="none" frame="frameless" />}
                columns={[
                    { id: "concept", label: labels.columns.concept, isRowHeader: true },
                    { id: "lesson", label: table.columns.lesson },
                    { id: "evidence", label: labels.columns.evidence },
                    { id: "state", label: table.columns.state, width: "fit" },
                ]}
                renderCell={(row, columnId) => (
                    <MilestoneConceptCell
                        concept={conceptCellOf(row.concept, props.props, isAllSoon)}
                        columnId={columnId}
                    />
                )}
            />
        </Section>
    )
}

/** The evidence runs as read-only facts, inside the row that folds them. */
const Runs = (props: PartProps) => {
    const { labels } = props.props
    if (props.view.runs.length === 0) return <Text tone="muted">{labels.runsEmptyText}</Text>
    return (
        <Section ariaLabel={labels.runsLabel}>
            <DescriptionList
                layout="stacked"
                items={props.view.runs.map((run) => ({
                    id: run.id,
                    term: run.concept,
                    description: [run.evidence, run.resultLabel, run.levelLabel, run.when]
                        .filter((part) => part !== "")
                        .join(" · "),
                }))}
            />
        </Section>
    )
}

/** What supports the concepts: how to prove one and the runs so far, closed; the how-to stands open while nothing has run. */
const Details = (props: PartProps) => {
    const { labels, table } = props.props
    return (
        <Accordion
            key={props.view.runs.length === 0 ? "none" : "some"}
            label={table.detailsLabel}
            defaultExpandedIds={props.view.runs.length === 0 ? ["how"] : []}
            items={[
                { id: "how", title: labels.howTitle, summary: table.howSummary, content: <ProofFlow {...props} /> },
                {
                    id: "runs",
                    title: labels.runsLabel,
                    summary: table.runsSummary,
                    content: <Runs {...props} />,
                },
            ]}
        />
    )
}

/** The page body for a settled milestone or its placeholder: what failed, the concepts and the closed rows. */
const Body = (props: BodyProps) => {
    const { alert, table, conceptHrefs } = props.props
    const href = alert === undefined ? "" : (conceptHrefs[alert.conceptId] ?? "")
    const way = href === "" ? {} : { action: { label: table.openEvidence, href } }
    return (
        <Stack gap="region">
            {alert === undefined ? null : (
                <Alert tone="negative" title={alert.title} description={alert.description} {...way} />
            )}
            <Concepts {...props} />
            <Details props={props.props} view={props.view} />
        </Stack>
    )
}

/** What the page of a milestone behind Premium or gone says, with the way out. */
const unavailableWordsOf = (labels: ProjectMilestoneData["labels"], isLocked: boolean, onPlans: () => void) => {
    // A notice of a failed read draws a link only for its way back, so the plans are a command of the block.
    return isLocked
        ? {
              reason: "forbidden" as const,
              message: labels.lockedTitle,
              description: labels.lockedText,
              actionLabel: labels.plans,
              onAction: onPlans,
              secondary: { label: labels.back, href: labels.backHref },
          }
        : {
              reason: "missing" as const,
              message: labels.notFound,
              description: labels.notFoundText,
              secondary: { label: labels.back, href: labels.backHref },
          }
}

/** Draws one milestone of a project in one column of reading width: what failed, the concepts and, closed, how to prove them and the runs. */
export const ProjectMilestoneBase = (props: ProjectMilestoneBaseProps) => {
    const { labels, slot } = props.props
    const trail = {
        label: labels.crumbTrail,
        items: [{ id: "projects", label: labels.crumbRoot, href: labels.crumbRootHref }],
    }
    const { fallbackTitle } = props.props.table
    // A milestone without a name yet: the trail still ends at this page, by the kind of thing it is.
    const fallbackHeader: PageHeaderContent = {
        breadcrumbs: { ...trail, items: [...trail.items, { id: "milestone", label: fallbackTitle }] },
        title: fallbackTitle,
    }
    if (props.props.isNotFound || props.props.isLocked) {
        return (
            <Page measure="reading" header={fallbackHeader}>
                <EmptyNotice
                    scope="page"
                    isError
                    media={{ icon: ProjectsGlyph }}
                    {...unavailableWordsOf(labels, props.props.isLocked, props.on.openPlans)}
                />
            </Page>
        )
    }
    if ("isError" in slot) {
        return (
            <Page measure="reading" header={fallbackHeader}>
                <EmptyNotice
                    scope="page"
                    isError
                    reason={slot.reason ?? "failed"}
                    message={props.props.slotLabels.error}
                    actionLabel={props.props.slotLabels.retry}
                    onAction={props.on.retry}
                />
            </Page>
        )
    }
    const { isLoading, header } = slotFrameOf<ProjectMilestoneView, PageHeaderContent>(slot, props.props.placeholder, {
        header: (view, loading) => ({
            breadcrumbs: {
                label: labels.crumbTrail,
                items: [
                    ...trail.items,
                    ...(loading
                        ? [
                              { id: "project", label: "", isLoading: true as const },
                              { id: "milestone", label: "", isLoading: true as const },
                          ]
                        : [
                              { id: "project", label: view.projectName, href: labels.backHref },
                              { id: "milestone", label: view.title },
                          ]),
                ],
            },
            title: view.title,
            meta: view.intro,
            status: <StateMark state={view.runState} label={view.stateLabel} />,
        }),
        headerFallback: fallbackHeader,
    })
    return (
        <Page measure="reading" isLoading={isLoading} header={header}>
            <SlotView<ProjectMilestoneView>
                slot={slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                render={(data, loading) => <Body props={props.props} view={data} isLoading={loading} />}
            />
        </Page>
    )
}
