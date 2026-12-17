import type { ReactNode } from "react"
import {
    Badge,
    CopyField,
    DataTable,
    Page,
    Section,
    Select,
    Stack,
    Switch,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import type { DataSlot, HarnessTool, SlotLabels } from "@/modules/types"

type HarnessUseTone = "success" | "danger" | "muted" | "accent" | "warning"

interface HarnessGuideItemView {
    readonly slug: string
    readonly title: string
    readonly summary: string
    readonly href: string
}

interface HarnessProbeItemView {
    readonly id: string
    readonly title: string
    readonly detail: string
    readonly outcome: string
    readonly tone: HarnessUseTone
    readonly isFailing: boolean
    readonly fixLabel: string
    readonly fixHref: string
}

interface HarnessDoctorPanelView {
    readonly command: string
    readonly ranAt: string
    readonly summary: string
    readonly probes: ReadonlyArray<HarnessProbeItemView>
}

interface HarnessTrialItemView {
    readonly id: string
    readonly title: string
    readonly summary: string
    readonly shortcuts: string
    readonly verdict: string
    readonly tone: HarnessUseTone
    readonly cost: string
}

interface HarnessUseLabels {
    readonly guidesTitle: string
    readonly guidesEmpty: string
    readonly doctorTitle: string
    readonly doctorCommandLabel: string
    readonly doctorCommandDescription: string
    readonly doctorEmpty: string
    readonly onlyFailingLabel: string
    readonly onlyFailingDescription: string
    readonly trialsTitle: string
    readonly trialsEmpty: string
    readonly trapColumn: string
    readonly shortcutsColumn: string
    readonly verdictColumn: string
    readonly costColumn: string
    readonly trialCommand: string
    readonly toolDescription: string
}

interface HarnessUseCopyLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
}

interface HarnessUseCommonLabels {
    readonly toolLabel: string
    readonly copy: HarnessUseCopyLabels
}

interface HarnessUseToolOption {
    readonly id: string
    readonly label: string
}

interface HarnessUseData {
    readonly header: PageHeaderContent
    readonly guides: DataSlot<ReadonlyArray<HarnessGuideItemView>>
    readonly guidesPlaceholder: ReadonlyArray<HarnessGuideItemView>
    readonly doctor: DataSlot<HarnessDoctorPanelView>
    readonly doctorPlaceholder: HarnessDoctorPanelView
    readonly trials: DataSlot<ReadonlyArray<HarnessTrialItemView>>
    readonly trialsPlaceholder: ReadonlyArray<HarnessTrialItemView>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessUseLabels
    readonly common: HarnessUseCommonLabels
    readonly tool: HarnessTool
    readonly toolOptions: ReadonlyArray<HarnessUseToolOption>
    readonly isOnlyFailing: boolean
}

interface HarnessUseHandlers {
    readonly retryGuides: () => void
    readonly retryDoctor: () => void
    readonly retryTrials: () => void
    readonly chooseTool: (value: string) => void
    readonly setOnlyFailing: (isOnlyFailing: boolean) => void
}

/** Props for {@link HarnessUseBase}: the resolved screen of part 2. */
export interface HarnessUseBaseProps {
    readonly props: HarnessUseData
    readonly on: HarnessUseHandlers
}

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

const probeRowOf = (probe: HarnessProbeItemView): ListRowData => ({
    id: probe.id,
    title: probe.title,
    ...(probe.detail === "" ? {} : { description: probe.detail }),
    badges: [{ label: probe.outcome, tone: probe.tone, isDot: true }],
    ...(probe.fixHref === "" ? {} : { action: { label: probe.fixLabel, href: probe.fixHref } }),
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
        verdict: <Badge tone={trial.tone}>{trial.verdict}</Badge>,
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
        empty={props.screen.props.labels.guidesEmpty}
    />
)

const DoctorRegion = (props: RegionProps<HarnessDoctorPanelView>) => {
    const { labels, common, isOnlyFailing } = props.screen.props
    const { view } = props
    return (
        <Stack gap="section">
            <Section
                title={labels.doctorTitle}
                headingLevel={2}
                fact={view.summary}
                meta={view.ranAt}
                isLoading={props.isLoading}
            >
                <Stack gap="inline">
                    <CopyField
                        label={labels.doctorCommandLabel}
                        description={labels.doctorCommandDescription}
                        value={view.command}
                        copyLabel={common.copy.copy}
                        copiedLabel={common.copy.copied}
                        copyErrorLabel={common.copy.copyError}
                        isLoading={props.isLoading}
                    />
                    <Switch
                        label={labels.onlyFailingLabel}
                        description={labels.onlyFailingDescription}
                        isSelected={isOnlyFailing}
                        onSelectedChange={props.screen.on.setOnlyFailing}
                        isLoading={props.isLoading}
                    />
                </Stack>
            </Section>
            <Section
                kind="list"
                ariaLabel={labels.doctorTitle}
                isLoading={props.isLoading}
                items={view.probes
                    .filter((probe) => !isOnlyFailing || probe.isFailing)
                    .map((probe) => probeRowOf(probe))}
                empty={labels.doctorEmpty}
            />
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
                    { id: "shortcuts", label: labels.shortcutsColumn, hideBelow: "tablet" },
                    { id: "verdict", label: labels.verdictColumn, width: "fit" },
                    { id: "cost", label: labels.costColumn, width: "fit", hideBelow: "tablet" },
                ]}
                rows={props.view.map((trial) => trialRowOf(trial))}
                renderCell={(row, columnId) => row.cells[columnId]}
                emptyContent={<Text tone="muted">{labels.trialsEmpty}</Text>}
            />
        </Section>
    )
}

/** Draws part 2: tool picker, guides list, doctor panel, and trials table. */
export const HarnessUseBase = (props: HarnessUseBaseProps) => {
    const { props: data, on } = props
    return (
        <Page header={data.header}>
            <Stack gap="region">
                <Section title={data.common.toolLabel} headingLevel={2} caption={data.labels.toolDescription}>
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
                </Section>
                <SlotView
                    slot={data.guides}
                    placeholder={data.guidesPlaceholder}
                    labels={data.slotLabels}
                    onRetry={on.retryGuides}
                    render={(view, isLoading) => <GuidesRegion view={view} isLoading={isLoading} screen={props} />}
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
