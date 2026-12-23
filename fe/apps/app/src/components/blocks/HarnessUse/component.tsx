import type { ReactNode } from "react"
import {
    Accordion,
    DataTable,
    DescriptionList,
    EmptyNotice,
    Page,
    Section,
    Select,
    Stack,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { DoctorCheck, SlotView, StateMark } from "@starci-next/ui"
import type {
    HarnessGuideItemView,
    HarnessDoctorPanelView,
    HarnessTrialItemView,
    HarnessUseBaseProps,
} from "@/modules/types"

interface RegionProps<View> {
    readonly view: View
    readonly isLoading: boolean
    readonly screen: HarnessUseBaseProps
}

type CellsRow = { readonly id: string; readonly cells: Readonly<Record<string, ReactNode>> }

const guideRowOf = (guide: HarnessGuideItemView): ListRowData => ({
    id: guide.slug,
    title: guide.title,
    description: guide.summary,
    href: guide.href,
})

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

const GuidesRegion = (props: RegionProps<ReadonlyArray<HarnessGuideItemView>>) => (
    <Section
        kind="list"
        title={props.screen.props.labels.guidesTitle}
        headingLevel={2}
        count={props.view.length}
        isLoading={props.isLoading}
        items={props.view.map((guide) => guideRowOf(guide))}
        empty={<EmptyNotice mark="none" message={props.screen.props.labels.guidesEmpty} />}
    />
)

/**
 * The newest `harness doctor` result: what is failing stands open with its fix, then the command that runs the check again; the
 * probes that are not failing wait in one closed row that says how they stand.
 */
const DoctorRegion = (props: RegionProps<HarnessDoctorPanelView>) => {
    const { labels, common } = props.screen.props
    const { view } = props
    const failing = view.probes.filter((probe) => probe.isFailing)
    const others = view.probes.filter((probe) => !probe.isFailing)
    return (
        <Stack gap="section">
            <Section
                title={labels.doctorTitle}
                headingLevel={2}
                {...(view.probes.length === 0 ? {} : { fact: view.summary })}
                meta={view.ranAt}
                isLoading={props.isLoading}
            >
                <DoctorCheck
                    failing={failing}
                    command={view.command}
                    labels={labels}
                    copy={common.copy}
                    isLoading={props.isLoading}
                />
            </Section>
            {view.probes.length === 0 ? <EmptyNotice mark="none" message={labels.doctorEmpty} /> : null}
            {others.length === 0 ? null : (
                <Accordion
                    label={labels.doctorTitle}
                    items={[
                        {
                            id: "others",
                            title: labels.doctorOthersTitle,
                            summary: view.othersSummary,
                            content: (
                                <DescriptionList
                                    isDivided
                                    items={others.map((probe) => ({
                                        id: probe.id,
                                        term: probe.title,
                                        description: <StateMark state={probe.state} label={probe.outcome} />,
                                    }))}
                                />
                            ),
                        },
                    ]}
                />
            )}
        </Stack>
    )
}

const TrialsRegion = (props: RegionProps<ReadonlyArray<HarnessTrialItemView>>) => {
    const { labels } = props.screen.props
    return (
        <Section
            title={labels.trialsTitle}
            headingLevel={2}
            count={props.view.length}
            caption={labels.trialCommand}
            isLoading={props.isLoading}
        >
            <DataTable
                label={labels.trialsTitle}
                isLoading={props.isLoading}
                columns={[
                    { id: "trap", label: labels.trapColumn },
                    { id: "shortcuts", label: labels.shortcutsColumn },
                    { id: "verdict", label: labels.verdictColumn, width: "fit" },
                    { id: "cost", label: labels.costColumn, width: "fit" },
                ]}
                rows={props.view.map((trial) => trialRowOf(trial))}
                renderCell={(row, columnId) => row.cells[columnId]}
                emptyContent={<EmptyNotice mark="none" message={labels.trialsEmpty} />}
            />
        </Section>
    )
}

/** Draws part 2: the tool, what the doctor says about the learner machine, the guides, then the trials. */
export const HarnessUseBase = (props: HarnessUseBaseProps) => {
    const { props: data, on } = props
    return (
        <Page header={data.header}>
            <Stack gap="region">
                <Section
                    kind="list"
                    layout="settings"
                    ariaLabel={data.common.toolLabel}
                    empty={null}
                    items={[
                        {
                            id: "tool",
                            title: data.common.toolLabel,
                            description: data.labels.toolDescription,
                            control: (
                                <Select
                                    label={data.common.toolLabel}
                                    isLabelHidden
                                    appearance="compact"
                                    options={data.toolOptions}
                                    value={data.tool}
                                    onValueChange={(tool) => {
                                        if (tool !== null) on.chooseTool(tool)
                                    }}
                                />
                            ),
                        },
                    ]}
                />
                <SlotView
                    slot={data.doctor}
                    forbidden="hide"
                    placeholder={data.doctorPlaceholder}
                    labels={data.slotLabels}
                    onRetry={on.retryDoctor}
                    render={(view, isLoading) => <DoctorRegion view={view} isLoading={isLoading} screen={props} />}
                />
                <SlotView
                    slot={data.guides}
                    placeholder={data.guidesPlaceholder}
                    labels={data.slotLabels}
                    onRetry={on.retryGuides}
                    render={(view, isLoading) => <GuidesRegion view={view} isLoading={isLoading} screen={props} />}
                />
                <SlotView
                    slot={data.trials}
                    forbidden="hide"
                    placeholder={data.trialsPlaceholder}
                    labels={data.slotLabels}
                    onRetry={on.retryTrials}
                    render={(view, isLoading) => <TrialsRegion view={view} isLoading={isLoading} screen={props} />}
                />
            </Stack>
        </Page>
    )
}
