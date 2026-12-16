import { Badge, Grid, Page, Stack, type PageHeaderContent } from "@starci/grammar/common"
import { ConceptCodeRead, MissingNotice, SlotView } from "@starci-next/ui"
import type { ConceptDraftView, DataSlot, ProjectConceptLabels, ProjectConceptView, SlotLabels } from "@/modules/types"
import {
    ConceptCiSection,
    ConceptCvPreview,
    ConceptEvidenceTiles,
    ConceptProbeSection,
    ConceptSlotsSection,
} from "./sections"

const blank = (width: number): string => "\u00a0".repeat(width)

interface ProjectConceptData {
    readonly slot: DataSlot<ProjectConceptView>
    readonly placeholder: ProjectConceptView
    readonly slotLabels: SlotLabels
    readonly labels: ProjectConceptLabels
    readonly isNotFound: boolean
    readonly draft: ConceptDraftView
    readonly isBusy: boolean
    readonly isProbing: boolean
    readonly issueWords: string
    readonly staticsBaseUrl: string
}

interface ProjectConceptHandlers {
    readonly retry: () => void
    readonly write: (key: keyof ConceptDraftView, value: string) => void
    readonly savePointer: () => void
    readonly explain: () => void
    readonly runProbes: () => void
}

/** Props for {@link ProjectConceptBase}. */
export type ProjectConceptBaseProps = {
    readonly props: ProjectConceptData
    readonly on: ProjectConceptHandlers
}

/** The fake concept page with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const PROJECT_CONCEPT_PLACEHOLDER: ProjectConceptView = {
    concept: {
        id: "placeholder",
        label: blank(10),
        stateLabel: blank(6),
        stateTone: "muted",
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
    },
    projectName: blank(6),
    milestoneTitle: blank(6),
    deployedUrl: "",
    probeLines: [],
    ci: undefined,
    rubric: [],
    cv: undefined,
}

const conceptHeaderOf = (labels: ProjectConceptLabels, view: ProjectConceptView): PageHeaderContent => ({
    breadcrumbs: {
        label: labels.crumbTrail,
        items: [
            { id: "projects", label: labels.crumbRoot, href: labels.crumbRootHref },
            { id: "project", label: view.projectName, href: labels.projectHref },
            { id: "milestone", label: view.milestoneTitle, href: labels.milestoneHref },
            { id: "concept", label: view.concept.label },
        ],
    },
    title: view.concept.label,
    meta: view.concept.proofLine,
    status: (
        <Badge isDot tone={view.concept.stateTone}>
            {view.concept.stateLabel}
        </Badge>
    ),
})

/** Draws the evidence page of one concept: evidence tiles, probe log, CI run, AI code read, and CV preview. */
export const ProjectConceptBase = (props: ProjectConceptBaseProps) => {
    const { labels, slot } = props.props
    if (props.props.isNotFound) {
        return (
            <Page>
                <MissingNotice
                    message={labels.notFound}
                    description={labels.notFoundText}
                    backLabel={labels.back}
                    backHref={labels.milestoneHref}
                />
            </Page>
        )
    }
    return (
        <SlotView<ProjectConceptView, PageHeaderContent>
            slot={slot}
            placeholder={props.props.placeholder}
            labels={props.props.slotLabels}
            onRetry={props.on.retry}
            header={(view) => conceptHeaderOf(labels, view)}
            headerFallback={{
                breadcrumbs: { label: labels.crumbTrail, items: [{ id: "projects", label: labels.crumbRoot }] },
                title: labels.crumbRoot,
            }}
            frame={({ header, isLoading, body }) => (
                <Page isLoading={isLoading} header={header}>
                    {body}
                </Page>
            )}
            render={(data, loading) => (
                <Stack gap="region">
                    <ConceptEvidenceTiles view={data} isLoading={loading} />
                    <ConceptSlotsSection view={data} labels={labels} isLoading={loading} />
                    <Grid
                        kind="pair"
                        leading={
                            <Stack gap="section">
                                <ConceptProbeSection
                                    view={data}
                                    labels={labels}
                                    isLoading={loading}
                                    isProbing={props.props.isProbing}
                                    onRunProbes={props.on.runProbes}
                                />
                                <ConceptCiSection view={data} labels={labels} isLoading={loading} />
                            </Stack>
                        }
                        trailing={
                            <Stack gap="section">
                                <ConceptCodeRead
                                    concept={data.concept}
                                    labels={labels}
                                    draft={props.props.draft}
                                    rubric={data.rubric}
                                    verdictLabels={labels.verdict}
                                    isBusy={props.props.isBusy}
                                    isLoading={loading}
                                    issueWords={props.props.issueWords}
                                    on={props.on}
                                />
                            </Stack>
                        }
                    />
                    <ConceptCvPreview
                        view={data}
                        labels={labels}
                        isLoading={loading}
                        staticsBaseUrl={props.props.staticsBaseUrl}
                    />
                </Stack>
            )}
        />
    )
}
