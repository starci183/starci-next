import type { ReactNode } from "react"
import { CopyField, DataTable, Page, RadioGroup, Section, Stack, Text } from "@starci/grammar/common"
import { AgentsGlyph, SlotView, StateMark } from "@starci-next/ui"
import type { HarnessTrialItemView, HarnessTrialsBaseProps, HarnessTrialsLabels } from "@/modules/types"

type CellsRow = { readonly id: string; readonly cells: Readonly<Record<string, ReactNode>> }

interface TrialsTableProps {
    readonly trials: ReadonlyArray<HarnessTrialItemView>
    readonly labels: HarnessTrialsLabels
    readonly isLoading: boolean
}

/** One trap: its name, what it tests, and the command that runs it with the chosen tool, ready to copy. */
const trialRowOf = (trial: HarnessTrialItemView, labels: HarnessTrialsLabels): CellsRow => ({
    id: trial.id,
    cells: {
        trap: (
            <Stack gap="inline">
                <Stack gap="identity">
                    <Text role="label.item">{trial.title}</Text>
                    <Text tone="muted">{trial.summary}</Text>
                </Stack>
                {trial.command === "" ? null : (
                    <CopyField
                        label={labels.commandLabel(trial.title)}
                        isLabelHidden
                        description={labels.trapName(trial.id)}
                        value={trial.command}
                        copyLabel={labels.copy}
                        copiedLabel={labels.copied}
                        copyErrorLabel={labels.copyError}
                    />
                )}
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
        isLoading={isLoading}
    >
        <Text tone="muted">{labels.trialNote}</Text>
        <DataTable
            label={labels.listTitle}
            isLoading={isLoading}
            columns={[
                { id: "trap", label: labels.trapColumn },
                { id: "shortcuts", label: labels.shortcutsColumn },
                { id: "verdict", label: labels.verdictColumn, width: "fit" },
                { id: "cost", label: labels.costColumn, width: "fit" },
            ]}
            rows={trials.map((trial) => trialRowOf(trial, labels))}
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
