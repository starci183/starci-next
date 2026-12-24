import {
    Accordion,
    Alert,
    DescriptionList,
    EmptyNotice,
    Link,
    Page,
    Section,
    Stack,
    Stepper,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { ProjectsGlyph, SlotView, StateMark } from "@starci-next/ui"
import {
    slotFrameOf,
    type ConceptCardView,
    type ProjectMilestoneBaseProps,
    type ProjectMilestoneData,
    type ProjectMilestoneView,
} from "@/modules/types"

export type { ProjectMilestoneBaseProps } from "@/modules/types"

const blank = (width: number): string => "\u00a0".repeat(width)

/** The fake milestone with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const PROJECT_MILESTONE_PLACEHOLDER: ProjectMilestoneView = {
    title: blank(10),
    projectName: blank(6),
    intro: blank(20),
    stateLabel: blank(6),
    runState: undefined,
    runs: [{ id: "placeholder", concept: blank(8), evidence: "", resultLabel: "", resultTone: "muted", levelLabel: "", when: "" }],
    concepts: [1, 2, 3].map((index) => ({
        id: `placeholder-${index}`,
        label: blank(10),
        stateLabel: blank(6),
        runState: undefined,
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

/** What every part of the page reads: the block data and the milestone, settled or fake. */
interface PartProps { readonly props: ProjectMilestoneData; readonly view: ProjectMilestoneView }

/** A part that draws its own skeleton. */
interface BodyProps extends PartProps { readonly isLoading: boolean }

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

/** One concept as a row: its kind and lesson, the state of each evidence slot and the whole row into its proof. */
const conceptRowOf = (concept: ConceptCardView, data: ProjectMilestoneData, isAllSoon: boolean): ListRowData => {
    const { labels, table } = data
    const href = data.conceptHrefs[concept.id] ?? ""
    const soonNote = !isAllSoon && concept.comingSoon ? labels.comingSoon.replace(/\.$/, "") : ""
    const about = [concept.runState === undefined ? concept.stateLabel : "", concept.kindLabel, concept.lessonHref === "" ? "" : `${table.columns.lesson}: ${concept.lessonTitle}`]
        .filter((part) => part !== "")
        .join(" · ")
    const evidence = [soonNote, ...concept.chips.map((chip) => `${chip.label}: ${(chip.mark === "" ? chip.state : chip.mark).toLocaleLowerCase("vi")}`)]
        .filter((part) => part !== "")
        .join(" · ")
    return {
        id: concept.id,
        title: concept.label,
        description: about,
        ...(concept.runState === undefined ? {} : { badges: [{ label: concept.stateLabel, state: concept.runState }] }),
        ...(evidence === "" ? {} : { detail: <Text tone="muted">{evidence}</Text> }),
        ...(href === "" ? {} : { href }),
    }
}

/** The concepts of the milestone, one row each. */
const Concepts = (props: BodyProps) => {
    const { labels, table } = props.props
    const isAllSoon = props.view.concepts.length > 0 && props.view.concepts.every((concept) => concept.comingSoon)
    return (
        <Section
            kind="list"
            title={labels.conceptsLabel}
            headingLevel={2}
            count={props.view.concepts.length}
            isLoading={props.isLoading}
            caption={isAllSoon ? `${table.legend} ${labels.comingSoon}` : table.legend}
            items={props.view.concepts.map((concept) => conceptRowOf(concept, props.props, isAllSoon))}
            empty={<EmptyNotice message={table.conceptsEmpty} mark="none" frame="frameless" />}
        />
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
                <Alert
                    tone="negative"
                    title={alert.title}
                    description={alert.description}
                    {...way}
                />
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
    if (props.props.isNotFound || props.props.isLocked) {
        return (
            // the title names what was asked for, so it does not repeat the one step of the trail
            <Page measure="reading" header={{ breadcrumbs: trail, title: props.props.table.fallbackTitle }}>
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
            <Page measure="reading" header={{ breadcrumbs: trail, title: labels.crumbRoot }}>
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
        headerFallback: { breadcrumbs: trail, title: labels.crumbRoot },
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
