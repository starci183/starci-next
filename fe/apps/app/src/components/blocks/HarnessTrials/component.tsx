import type { ReactNode } from "react"
import { DataTable, Page, RadioGroup, Section, Stack, Text } from "@starci/grammar/common"
import { AgentsGlyph, SlotView, StateMark } from "@starci-next/ui"
import type { HarnessTrialItemView, HarnessTrialsBaseProps, HarnessTrialsLabels } from "@/modules/types"

type CellsRow = { readonly id: string; readonly cells: Readonly<Record<string, ReactNode>> }

interface TrialsTableProps {
    readonly trials: ReadonlyArray<HarnessTrialItemView>
    readonly labels: HarnessTrialsLabels
    readonly isLoading: boolean
}

const trialRowOf = (trial: HarnessTrialItemView): CellsRow => ({
    id: trial.id,
    cells: {
        trap: (
            <Stack gap="identity">
                <Text role="label.item">{trial.title}</Text>
                <Text tone="muted">{trial.summary}</Text>
            </Stack>
        ),
        shortcuts: <Text>{trial.shortcuts}</Text>,
        verdict: <StateMark state={trial.state} label={trial.verdict} />,
        cost: <Text tone="muted">{trial.cost}</Text>,
    },
})

const TrialsTable = ({ trials, labels, isLoading }: TrialsTableProps) => (
    <Section
        title={labels.listTitle}
        headingLevel={2}
        count={trials.length}
        caption={labels.trialCommand}
        isLoading={isLoading}
    >
        <DataTable
            label={labels.listTitle}
            isLoading={isLoading}
            columns={[
                { id: "trap", label: labels.trapColumn },
                { id: "shortcuts", label: labels.shortcutsColumn },
                { id: "verdict", label: labels.verdictColumn, width: "fit" },
                { id: "cost", label: labels.costColumn, width: "fit" },
            ]}
            rows={trials.map((trial) => trialRowOf(trial))}
            renderCell={(row, columnId) => row.cells[columnId]}
            emptyContent={null}
        />
    </Section>
)

/** Draws the traps that test an agent: the tool, then one table to compare how each trap ended. */
export const HarnessTrialsBase = (props: HarnessTrialsBaseProps) => {
    const { props: data, on } = props
    return (
    <Page header={data.header}>
        <RadioGroup
            label={data.labels.toolLabel}
            options={data.toolOptions}
            value={data.tool}
            onValueChange={on.chooseTool}
        />
        <SlotView
            slot={data.trials}
            scope="page"
            placeholder={data.trialsPlaceholder}
            labels={data.slotLabels}
            emptyScope="page"
            emptyIconSource={AgentsGlyph}
            emptyAction={{ label: data.labels.seeOther, onPress: () => on.chooseTool(data.otherTool) }}
            onRetry={on.retry}
            render={(trials, isLoading) => (
                <TrialsTable trials={trials} labels={data.labels} isLoading={isLoading} />
            )}
        />
    </Page>
    )
}
