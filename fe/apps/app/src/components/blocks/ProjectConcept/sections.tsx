import {
    Alert,
    Badge,
    Button,
    Cluster,
    DescriptionList,
    EmptyNotice,
    Grid,
    Link,
    Section,
    Stack,
    StaticsProvider,
    SurfaceCard,
    Terminal,
    Text,
} from "@starci/grammar/common"
import { ArtImage, areaArt } from "@starci-next/ui"
import type { ProjectConceptLabels, ProjectConceptView } from "@/modules/types"

interface ConceptEvidenceTilesProps {
    readonly view: ProjectConceptView
    readonly isLoading: boolean
}

interface ConceptSlotsSectionProps {
    readonly view: ProjectConceptView
    readonly labels: ProjectConceptLabels
    readonly isLoading: boolean
}

interface ConceptCiSectionProps {
    readonly view: ProjectConceptView
    readonly labels: ProjectConceptLabels
    readonly isLoading: boolean
}

interface ConceptProbeSectionProps {
    readonly view: ProjectConceptView
    readonly labels: ProjectConceptLabels
    readonly isLoading: boolean
    readonly isProbing: boolean
    readonly onRunProbes: () => void
}

interface ConceptCvPreviewProps {
    readonly view: ProjectConceptView
    readonly labels: ProjectConceptLabels
    readonly isLoading: boolean
    readonly staticsBaseUrl: string
}

interface GroundToneProp {
    readonly groundTone?: "success" | "danger"
}

const groundOf = (tone: "success" | "warning" | "muted"): GroundToneProp => {
    if (tone === "success") return { groundTone: "success" }
    return tone === "warning" ? { groundTone: "danger" } : {}
}

const noteOf = (view: ProjectConceptView, chipId: string, mark: string): string => {
    if (chipId === "probe") return view.probeLines.find((line) => !line.passed)?.text ?? mark
    return mark
}

/** Renders the three evidence tiles at the top of the concept page. */
export const ConceptEvidenceTiles = (props: ConceptEvidenceTilesProps) => {
    const { concept, rubric } = props.view
    const met = rubric.filter((row) => row.verdict === "met").length
    return (
        <Grid kind="cards" columns={3}>
            {concept.chips.map((chip) => (
                <SurfaceCard
                    key={chip.id}
                    kind="tile"
                    name={chip.label}
                    figure={chip.id === "code-read" && rubric.length > 0 ? `${met}/${rubric.length}` : chip.state}
                    description={noteOf(props.view, chip.id, chip.mark)}
                    {...groundOf(chip.tone)}
                    isLoading={props.isLoading}
                />
            ))}
        </Grid>
    )
}

/** Renders rejection alert, AI teacher question, and linked lesson. */
export const ConceptSlotsSection = (props: ConceptSlotsSectionProps) => {
    const { concept } = props.view
    const { labels } = props
    if (concept.rejection === undefined && concept.aiQuestion === "" && concept.lessonHref === "") return null
    return (
        <Section title={labels.slotsTitle} headingLevel={2} isLoading={props.isLoading}>
            <Stack gap="inline">
                {concept.rejection === undefined ? null : <Alert tone="negative" title={concept.rejection.text} />}
                {concept.aiQuestion === "" ? null : <Text>{`${labels.questionLabel}: ${concept.aiQuestion}`}</Text>}
                {concept.lessonHref === "" ? null : (
                    <Link variant="plain" href={concept.lessonHref}>
                        {`${labels.lesson}: ${concept.lessonTitle}`}
                    </Link>
                )}
            </Stack>
        </Section>
    )
}

/** Renders the probe terminal log and run button. */
export const ConceptProbeSection = (props: ConceptProbeSectionProps) => {
    const { labels, view } = props
    const lines =
        view.probeLines.length === 0
            ? []
            : [
                  `$ probe ${view.deployedUrl}`,
                  ...view.probeLines.map((line) => `${line.passed ? "✓" : "✗"} ${line.text}`),
              ]
    return (
        <Section
            title={view.deployedUrl === "" ? labels.probeTitle : `${labels.probeOn} ${view.deployedUrl}`}
            headingLevel={2}
            isLoading={props.isLoading}
        >
            <Stack gap="inline">
                {lines.length === 0 ? (
                    <EmptyNotice
                        message={view.deployedUrl === "" ? labels.probeNoDeploy : labels.probeEmpty}
                        mark="none"
                        frame="frameless"
                    />
                ) : (
                    <Terminal label={labels.probeTitle} lines={lines} />
                )}
                <Cluster gap="identity" wrap>
                    <Button
                        variant="border"
                        isPending={props.isProbing}
                        isDisabled={view.deployedUrl === "" || props.isProbing}
                        onPress={props.onRunProbes}
                    >
                        {props.isProbing ? labels.probeRunning : labels.probeRun}
                    </Button>
                </Cluster>
            </Stack>
        </Section>
    )
}

/** Renders the latest signed CI run details. */
export const ConceptCiSection = (props: ConceptCiSectionProps) => {
    const { labels } = props
    const { ci } = props.view
    return (
        <Section title={labels.ciTitle} headingLevel={2} isLoading={props.isLoading}>
            {ci === undefined ? (
                <EmptyNotice message={labels.ciEmpty} mark="none" frame="frameless" />
            ) : (
                <DescriptionList
                    density="compact"
                    isDivided
                    items={[
                        { id: "run", term: labels.ciRun, description: ci.run },
                        { id: "commit", term: labels.ciCommit, description: <Text role="code">{ci.commit}</Text> },
                        {
                            id: "verdict",
                            term: labels.ciVerdict,
                            description: <Badge tone={ci.verdictTone}>{ci.verdictLabel}</Badge>,
                        },
                        { id: "when", term: labels.ciWhen, description: ci.when },
                    ]}
                />
            )}
        </Section>
    )
}

/** Renders the CV line preview and Ask Claude button. */
export const ConceptCvPreview = (props: ConceptCvPreviewProps) => {
    const { labels } = props
    const { cv } = props.view
    return (
        <Section title={labels.cvTitle} headingLevel={2} isLoading={props.isLoading} caption={labels.cvNote}>
            <Stack gap="inline">
                {cv === undefined ? (
                    <EmptyNotice message={labels.cvEmpty} mark="none" frame="frameless" />
                ) : (
                    <Stack gap="identity">
                        <StaticsProvider baseUrl={props.staticsBaseUrl}>
                            <ArtImage asset={areaArt("cv")} base={props.staticsBaseUrl} />
                        </StaticsProvider>
                        <Badge tone={cv.isProved ? "success" : "muted"}>
                            {cv.isProved ? labels.cvVerified : labels.cvPreview}
                        </Badge>
                        <Text>{cv.text}</Text>
                        <Text tone="muted">{cv.evidence}</Text>
                    </Stack>
                )}
                <Cluster gap="identity" wrap>
                    <Button variant="border" href={labels.askClaudeHref}>
                        {labels.askClaude}
                    </Button>
                </Cluster>
            </Stack>
        </Section>
    )
}
