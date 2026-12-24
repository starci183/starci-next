import { Badge, Cluster, DescriptionList, RelativeTime, Section, Stack, Text } from "@starci/grammar/common"
import type { ProjectDetailLabels, ProjectDetailView, RunRowView } from "../ProjectAside/types"

/** What one run is worded from: the run and the language of its time. */
type RunWordsProps = { readonly row: RunRowView; readonly locale: string }

/** One run in words: what it ran on, the verdict and when. */
const RunWords = (props: RunWordsProps) => (
    <Stack gap="row">
        <Cluster gap="inline" wrap align="center">
            <Text>{[props.row.detail, props.row.verdict?.state === undefined ? props.row.verdict?.label : ""].filter(Boolean).join(" · ")}</Text>
            {props.row.verdict?.state === undefined ? null : <Badge state={props.row.verdict.state}>{props.row.verdict.label}</Badge>}
        </Cluster>
        {props.row.at === "" ? null : (
            <RelativeTime dateTime={props.row.at} locale={props.locale} size="sm" tone="muted" />
        )}
    </Stack>
)

/** What the runs need: the project, the words and the language of their times. */
type RunsCardProps = {
    readonly view: ProjectDetailView
    readonly labels: ProjectDetailLabels
    readonly locale: string
}

/** The latest runs, the signed CI run and the server probe run, as read-only facts inside the row that folds them. */
export const RunsCard = (props: RunsCardProps) =>
    props.view.runs.length === 0 ? (
        <Text tone="muted">{props.labels.runsEmpty}</Text>
    ) : (
        <Section ariaLabel={props.labels.runsTitle}>
            <DescriptionList
                layout="stacked"
                items={props.view.runs.map((row) => ({
                    id: row.id,
                    term: row.kind,
                    description: <RunWords row={row} locale={props.locale} />,
                }))}
            />
        </Section>
    )
