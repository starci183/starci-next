import {
    Accordion,
    Badge,
    Button,
    Cluster,
    DescriptionList,
    Section,
    Stack,
    Terminal,
    Text,
    type AccordionItem,
    type ListRowData,
    type InlineStatusState,
} from "@starci/grammar/common"
import type { ProjectConceptLabels, ProjectConceptView, RubricVerdict } from "./types"

interface ConceptDetailsProps {
    readonly view: ProjectConceptView
    readonly labels: ProjectConceptLabels
    readonly isLoading: boolean
}

/** The run state of a verdict; a criterion half met was graded, nothing waits, so it has a tone and no state glyph. */
const VERDICT_STATE: Readonly<Record<Exclude<RubricVerdict, "partial">, InlineStatusState>> = {
    met: "done",
    missing: "error",
}

const rubricRowsOf = (view: ProjectConceptView, labels: ProjectConceptLabels): ReadonlyArray<ListRowData> =>
    view.rubric.map((row): ListRowData => ({
        id: row.id,
        title: row.text,
        badges: [
            row.verdict === "partial"
                ? { label: labels.verdict.partial, tone: "warning" }
                : { label: labels.verdict[row.verdict], state: VERDICT_STATE[row.verdict] },
        ],
    }))

const probeContentOf = (view: ProjectConceptView, labels: ProjectConceptLabels) =>
    view.probeLines.length === 0 ? (
        <Text tone="muted">{view.deployedUrl === "" ? labels.probeNoDeploy : labels.probeEmpty}</Text>
    ) : (
        <Terminal
            label={labels.probeTitle}
            lines={[
                `$ probe ${view.deployedUrl}`,
                ...view.probeLines.map((line) => `${line.passed ? "✓" : "✗"} ${line.text}`),
            ]}
        />
    )

const ciContentOf = (view: ProjectConceptView, labels: ProjectConceptLabels) =>
    view.ci === undefined ? (
        <Text tone="muted">{labels.ciEmpty}</Text>
    ) : (
        <Section ariaLabel={labels.ciTitle}>
            <DescriptionList
                density="compact"
                isDivided
                items={[
                    { id: "run", term: labels.ciRun, description: view.ci.run },
                    { id: "commit", term: labels.ciCommit, description: <Text role="code">{view.ci.commit}</Text> },
                    {
                        id: "verdict",
                        term: labels.ciVerdict,
                        description: <Badge state={view.ci.verdictState}>{view.ci.verdictLabel}</Badge>,
                    },
                    { id: "when", term: labels.ciWhen, description: view.ci.when },
                ]}
            />
        </Section>
    )

const cvContentOf = (view: ProjectConceptView, labels: ProjectConceptLabels) => (
    <Stack gap="inline">
        {view.cv === undefined ? (
            <Text tone="muted">{labels.cvEmpty}</Text>
        ) : (
            <Stack gap="identity">
                <Text>{view.cv.text}</Text>
                <Text tone="muted">{view.cv.evidence}</Text>
            </Stack>
        )}
        <Text tone="muted">{labels.cvNote}</Text>
        <Cluster gap="identity" wrap>
            <Button variant="border" href={labels.askClaudeHref} endArrow>
                {labels.askClaude}
            </Button>
        </Cluster>
    </Stack>
)

/**
 * What supports the evidence: the probe log, the CI run, the rubric and the CV line, folded with their answers on the rows.
 * A rubric with a criterion still not met is what to fix next, so it stands open above them.
 */
export const ConceptDetails = (props: ConceptDetailsProps) => {
    const { view, labels } = props
    const hasGaps = view.rubric.some((row) => row.verdict !== "met")
    const rubric: ReadonlyArray<AccordionItem> = hasGaps
        ? []
        : [
              {
                  id: "rubric",
                  title: labels.rubricTitle,
                  summary: view.summaries.rubric,
                  content:
                      view.rubric.length === 0 ? (
                          <Text tone="muted">{labels.rubricEmpty}</Text>
                      ) : (
                          <Section
                              kind="list"
                              ariaLabel={labels.rubricTitle}
                              items={rubricRowsOf(view, labels)}
                              empty={null}
                          />
                      ),
              },
          ]
    // A concept that asks for no probe and has no result of one has nothing to fold under that name.
    const hasProbe = view.probeLines.length > 0 || view.concept.chips.some((chip) => chip.id === "probe")
    const probe: ReadonlyArray<AccordionItem> = hasProbe
        ? [
              {
                  id: "probe",
                  title: labels.probeTitle,
                  summary: view.summaries.probe,
                  content: probeContentOf(view, labels),
              },
          ]
        : []
    return (
        <Stack gap="section">
            {hasGaps ? (
                <Section
                    kind="list"
                    title={labels.rubricTitle}
                    headingLevel={2}
                    isLoading={props.isLoading}
                    items={rubricRowsOf(view, labels)}
                    empty={null}
                />
            ) : null}
            <Section ariaLabel={labels.detailsLabel} isLoading={props.isLoading}>
                <Accordion
                    label={labels.detailsLabel}
                    headingLevel={2}
                    items={[
                        ...probe,
                        {
                            id: "ci",
                            title: labels.ciTitle,
                            summary: view.summaries.ci,
                            content: ciContentOf(view, labels),
                        },
                        ...rubric,
                        {
                            id: "cv",
                            title: view.cvTitle,
                            summary: view.summaries.cv,
                            content: cvContentOf(view, labels),
                        },
                    ]}
                />
            </Section>
        </Stack>
    )
}
