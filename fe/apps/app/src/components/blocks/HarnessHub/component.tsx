import { Page, Section, Select, Stack, type ListRowData, type PageHeaderContent } from "@starci/grammar/common"
import { AgentsGlyph, SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type HarnessPart, type HarnessTool, type SlotLabels } from "@/modules/types"

/** One part row in the harness hub list. */
export interface HarnessPartRowView {
    readonly id: HarnessPart
    readonly title: string
    readonly description: string
    readonly topics: string
    readonly progress: string
    readonly isDone: boolean
    readonly href: string
}

/** One figure item in the harness hub ribbon. */
export interface HarnessFigureView {
    readonly id: string
    readonly term: string
    readonly value: string
    readonly unit?: string
}

/** Resolved view data inside the hub slot. */
export interface HarnessHubView {
    readonly figures: ReadonlyArray<HarnessFigureView>
    readonly parts: ReadonlyArray<HarnessPartRowView>
}

/** Copy labels for {@link HarnessHubBase}. */
export interface HarnessHubLabels {
    readonly figuresLabel: string
    readonly partsTitle: string
    readonly partDone: string
    readonly toolTitle: string
    readonly toolDescription: string
    readonly empty: string
    readonly emptyText: string
    /** The one way on from an area with no part. */
    readonly emptyAction: string
    readonly emptyHref: string
    readonly open: string
}

/** Shared labels needed by {@link HarnessHubBase}. */
export interface HarnessHubCommonLabels {
    readonly toolLabel: string
}

/** One selectable tool option. */
export interface HarnessToolOption {
    readonly id: string
    readonly label: string
}

/** Resolved props data for {@link HarnessHubBase}. */
export interface HarnessHubData {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<HarnessHubView>
    readonly placeholder: HarnessHubView
    readonly slotLabels: SlotLabels
    readonly labels: HarnessHubLabels
    readonly common: HarnessHubCommonLabels
    readonly tool: HarnessTool
    readonly toolOptions: ReadonlyArray<HarnessToolOption>
}

/** Actions handled by {@link HarnessHubBase}. */
export interface HarnessHubHandlers {
    readonly retry: () => void
    readonly chooseTool: (value: string) => void
}

/** Props for {@link HarnessHubBase}: the resolved screen of the hub. */
export interface HarnessHubBaseProps {
    readonly props: HarnessHubData
    readonly on: HarnessHubHandlers
}

/** Props for {@link HubBody}. */
interface HubBodyProps {
    readonly view: HarnessHubView
    readonly hub: HarnessHubBaseProps
    readonly isLoading: boolean
}

/** One part as a list row: its number, what it holds and where the learner stands in it. */
const rowOf = (row: HarnessPartRowView, index: number, labels: HarnessHubLabels): ListRowData => ({
    id: row.id,
    title: row.title,
    description: row.description,
    leading: { position: index + 1 },
    ...(row.isDone ? { badges: [{ label: labels.partDone, state: "done" }] as const } : {}),
    meta: { text: [row.progress, row.topics].filter((part) => part !== "").join(" · ") },
    href: row.href,
})

/** The ribbon of figures and the list of the three parts. */
const HubBody = (props: HubBodyProps) => (
    <Stack gap="region">
        <Section
            kind="figures"
            ariaLabel={props.hub.props.labels.figuresLabel}
            isLoading={props.isLoading}
            items={props.view.figures.map((figure) => ({
                id: figure.id,
                term: figure.term,
                value: figure.value,
                ...(figure.unit === undefined ? {} : { unit: figure.unit }),
            }))}
        />
        <Section
            kind="list"
            title={props.hub.props.labels.partsTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={props.view.parts.map((part, index) => rowOf(part, index, props.hub.props.labels))}
            empty={props.hub.props.labels.empty}
        />
    </Stack>
)

/**
 * Draws the harness hub: the band with the four tabs, the ribbon of the learner's progress, the three parts as one flat list, and the
 * tool picker (Claude Code or Codex) the guides and the trials follow.
 */
export const HarnessHubBase = (props: HarnessHubBaseProps) => {
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page measure="reading" header={props.props.header} isLoading={isLoading}>
            <Stack gap="region">
                <SlotView
                    slot={props.props.slot}
                    placeholder={props.props.placeholder}
                    labels={props.props.slotLabels}
                    emptyIconSource={AgentsGlyph}
                    emptyDescription={props.props.labels.emptyText}
                    emptyAction={{ label: props.props.labels.emptyAction, href: props.props.labels.emptyHref }}
                    onRetry={props.on.retry}
                    render={(view, loading) => <HubBody view={view} hub={props} isLoading={loading} />}
                />
                <Section
                    kind="list"
                    layout="settings"
                    ariaLabel={props.props.labels.toolTitle}
                    isLoading={isLoading}
                    empty={null}
                    items={[
                        {
                            id: "tool",
                            title: props.props.labels.toolTitle,
                            description: props.props.labels.toolDescription,
                            control: (
                                <Select
                                    label={props.props.common.toolLabel}
                                    isLabelHidden
                                    appearance="compact"
                                    options={props.props.toolOptions}
                                    value={props.props.tool}
                                    onValueChange={(tool) => {
                                        if (tool !== null) props.on.chooseTool(tool)
                                    }}
                                />
                            ),
                        },
                    ]}
                />
            </Stack>
        </Page>
    )
}
