import { Page, Section, Tabs, type ListRowData, type PageHeaderContent } from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

/** Filter tab item for the builds list. */
export interface HarnessBuildFilterTab {
    readonly id: string
    readonly label: string
    readonly count: number
}

/** One build item in the builds list. */
export interface HarnessBuildItemView {
    readonly id: string
    readonly title: string
    readonly summary: string
    readonly keys: string
    readonly practising: string
    readonly proved: string
    readonly isDone: boolean
    readonly href: string
}

/** Copy labels for {@link HarnessBuildsBase}. */
export interface HarnessBuildsLabels {
    readonly listTitle: string
    readonly empty: string
    readonly noMatch: string
    readonly filterLabel: string
}

/** Resolved view data for {@link HarnessBuildsBase}. */
export interface HarnessBuildsData {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<ReadonlyArray<HarnessBuildItemView>>
    readonly placeholder: ReadonlyArray<HarnessBuildItemView>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessBuildsLabels
    readonly filter: string
    readonly tabs: ReadonlyArray<HarnessBuildFilterTab>
}

/** Actions handled by {@link HarnessBuildsBase}. */
export interface HarnessBuildsHandlers {
    readonly retry: () => void
    readonly filter: (id: string) => void
}

/** Props for {@link HarnessBuildsBase}: the resolved screen of the list of builds. */
export interface HarnessBuildsBaseProps {
    readonly props: HarnessBuildsData
    readonly on: HarnessBuildsHandlers
}

/** One build as a row: its title and summary, the stack as its meta, the stage count and the e2e count as chips. */
const rowOf = (build: HarnessBuildItemView): ListRowData => ({
    id: build.id,
    title: build.title,
    description: build.summary,
    badges: [
        { label: build.proved, tone: build.isDone ? "success" : "muted" },
        { label: build.practising, tone: "muted" },
    ],
    meta: { text: build.keys },
    href: build.href,
})

/** Draws the builds of part 1 as one flat list, each with its e2e and stage counts. */
export const HarnessBuildsBase = (props: HarnessBuildsBaseProps) => {
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page header={props.props.header} isLoading={isLoading}>
            <SlotView
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                render={(builds, loading) => (
                    <Section
                        kind="list"
                        title={props.props.labels.listTitle}
                        headingLevel={2}
                        count={builds.length}
                        isLoading={loading}
                        filter={
                            <Tabs
                                kind="filter"
                                label={props.props.labels.filterLabel}
                                items={props.props.tabs.map((tab) => ({
                                    id: tab.id,
                                    label: tab.label,
                                    count: tab.count,
                                }))}
                                selectedKey={props.props.filter}
                                onSelect={props.on.filter}
                            />
                        }
                        items={builds.map((build) => rowOf(build))}
                        empty={props.props.labels.empty}
                    />
                )}
            />
        </Page>
    )
}
