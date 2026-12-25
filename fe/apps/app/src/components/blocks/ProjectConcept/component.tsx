import { EmptyNotice, Page, Stack, type PageHeaderContent } from "@starci/grammar/common"
import {
    ConceptCodeRead,
    ConceptDetails,
    ConceptEvidenceList,
    ConceptNotice,
    MissingNotice,
    SlotView,
    type ConceptEditor,
    StateMark,
    type ConceptFieldProblem,
} from "@starci-next/ui"
import {
    slotFrameOf,
    type ConceptDraftView,
    type DataSlot,
    type ProjectConceptLabels,
    type ProjectConceptView,
    type SlotLabels,
} from "@/modules/types"

const blank = (width: number): string => "\u00a0".repeat(width)

/** The project and milestone the trail names while the concept is not found; empty while they are unknown. */
interface MissingTrail {
    readonly projectName: string
    readonly milestoneTitle: string
}

interface ProjectConceptData {
    readonly slot: DataSlot<ProjectConceptView>
    readonly placeholder: ProjectConceptView
    readonly slotLabels: SlotLabels
    readonly labels: ProjectConceptLabels
    readonly isNotFound: boolean
    readonly missingTrail: MissingTrail
    readonly draft: ConceptDraftView
    readonly isBusy: boolean
    readonly isProbing: boolean
    readonly issueWords: string
    readonly problem: ConceptFieldProblem | undefined
    readonly editor: ConceptEditor | null
}

interface ProjectConceptHandlers {
    readonly retry: () => void
    readonly write: (key: keyof ConceptDraftView, value: string) => void
    readonly savePointer: () => void
    readonly explain: () => void
    readonly runProbes: () => void
    readonly openEditor: (editor: ConceptEditor) => void
    readonly closeEditor: () => void
}

/** Props for {@link ProjectConceptBase}. */
export type ProjectConceptBaseProps = {
    readonly props: ProjectConceptData
    readonly on: ProjectConceptHandlers
}

const blankChip = (id: string) => ({
    id,
    label: blank(10),
    state: blank(6),
    runState: undefined,
    mark: blank(12),
    isProof: false,
})

/** The fake concept page with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const PROJECT_CONCEPT_PLACEHOLDER: ProjectConceptView = {
    concept: {
        id: "placeholder",
        label: blank(10),
        stateLabel: blank(6),
        runState: undefined,
        kindLabel: blank(6),
        proofLine: blank(12),
        lessonHref: "",
        lessonTitle: "",
        where: blank(8),
        comingSoon: false,
        chips: [blankChip("test"), blankChip("e2e")],
        rejection: undefined,
        aiQuestion: "",
        relearnLabel: "",
        relearnHref: "",
        needsCodeRead: false,
    },
    projectName: blank(6),
    milestoneTitle: blank(6),
    deployedUrl: "",
    endpoint: "",
    probeLines: [],
    ci: undefined,
    rubric: [],
    cv: undefined,
    cvTitle: blank(10),
    summaries: { probe: blank(8), ci: blank(8), rubric: blank(8), cv: blank(8) },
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
    status: <StateMark state={view.concept.runState} label={view.concept.stateLabel} />,
})

interface ConceptFailedProps {
    readonly slot: DataSlot<ProjectConceptView>
    readonly slotLabels: SlotLabels
    readonly labels: ProjectConceptLabels
    readonly onRetry: () => void
}

/** The whole page could not be read: one notice; a concept that is gone offers the way back instead of a retry. */
const ConceptFailed = (props: ConceptFailedProps) => {
    const { slotLabels, labels } = props
    const reason = "isError" in props.slot ? props.slot.reason : undefined
    const way =
        reason === "missing"
            ? { secondary: { label: labels.back, href: labels.milestoneHref } }
            : { actionLabel: slotLabels.retry, onAction: props.onRetry }
    return (
        <EmptyNotice
            scope="page"
            isError
            {...(reason === undefined ? {} : { reason })}
            message={slotLabels.error}
            {...(slotLabels.errorDescription === undefined ? {} : { description: slotLabels.errorDescription })}
            {...way}
        />
    )
}

/**
 * The header while the concept has no name: the trail still ends at this page, by the kind of thing it is, after the project and the
 * milestone where they are known.
 */
const unnamedHeaderOf = (
    labels: ProjectConceptLabels,
    { projectName, milestoneTitle }: MissingTrail,
): PageHeaderContent => ({
    breadcrumbs: {
        label: labels.crumbTrail,
        items: [
            { id: "projects", label: labels.crumbRoot, href: labels.crumbRootHref },
            ...(projectName === "" ? [] : [{ id: "project", label: projectName, href: labels.projectHref }]),
            ...(milestoneTitle === "" ? [] : [{ id: "milestone", label: milestoneTitle, href: labels.milestoneHref }]),
            { id: "concept", label: labels.fallbackTitle },
        ],
    },
    title: labels.fallbackTitle,
})

/** Draws the evidence page of one concept: what waits on the learner, one row per evidence, the folded support and the two editors. */
export const ProjectConceptBase = (props: ProjectConceptBaseProps) => {
    const { labels, slot } = props.props
    if (props.props.isNotFound) {
        return (
            <Page measure="reading" header={unnamedHeaderOf(labels, props.props.missingTrail)}>
                <MissingNotice
                    message={labels.notFound}
                    description={labels.notFoundText}
                    backLabel={labels.back}
                    backHref={labels.milestoneHref}
                />
            </Page>
        )
    }
    const { placeholder, slotLabels, isProbing, draft, isBusy, issueWords, problem, editor } = props.props
    const { isLoading, header } = slotFrameOf(slot, placeholder, {
        header: (view) => conceptHeaderOf(labels, view),
        headerFallback: unnamedHeaderOf(labels, props.props.missingTrail),
    })
    const renderConcept = (data: ProjectConceptView, loading: boolean) => {
        const part = { view: data, labels, isProbing, on: props.on }
        return (
            <Stack gap="section">
                <ConceptNotice {...part} issueWords={editor === null ? issueWords : ""} />
                <ConceptEvidenceList {...part} isLoading={loading} />
                <ConceptDetails view={data} labels={labels} isLoading={loading} />
                <ConceptCodeRead
                    conceptId={data.concept.id}
                    editor={editor}
                    labels={labels}
                    draft={draft}
                    isBusy={isBusy}
                    issueWords={issueWords}
                    problem={problem}
                    on={{
                        write: props.on.write,
                        savePointer: props.on.savePointer,
                        explain: props.on.explain,
                        close: props.on.closeEditor,
                    }}
                />
            </Stack>
        )
    }
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            {"isError" in slot ? (
                <ConceptFailed slot={slot} slotLabels={slotLabels} labels={labels} onRetry={props.on.retry} />
            ) : (
                <SlotView<ProjectConceptView>
                    labels={slotLabels}
                    placeholder={placeholder}
                    slot={slot}
                    onRetry={props.on.retry}
                    render={renderConcept}
                />
            )}
        </Page>
    )
}
