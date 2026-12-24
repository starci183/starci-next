import { EmptyNotice, Page, Section, Tabs, Text, type ListRowData, type PageHeaderContent } from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels, HarnessPageEmpty, HarnessPageFailure } from "@/modules/types"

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
    readonly done: string
    readonly underWay: string
    readonly isDone: boolean
    readonly status: "proved" | "practising" | "todo"
    readonly href: string
}

/** Copy labels for {@link HarnessBuildsBase}. */
export interface HarnessBuildsLabels {
    readonly listTitle: string
    readonly empty: string
    readonly noMatch: string
    readonly filterLabel: string
    readonly clearFilter: string
    readonly backLabel: string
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
    readonly backHref: string
    readonly pageNotice: HarnessPageFailure | undefined
    readonly pageEmpty: HarnessPageEmpty | undefined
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

/** The chip of a build: every stage proved, or some stage under way; one not begun has none. */
const badgesOf = (build: HarnessBuildItemView): Pick<ListRowData, "badges"> => {
    if (build.isDone) return { badges: [{ label: build.done, state: "done" }] }
    return build.status === "practising" ? { badges: [{ label: build.underWay, state: "inProgress" }] } : {}
}

/** One build as a row: its title and summary, the stack as its meta, the stage count as its chip, the e2e count under it. */
const rowOf = (build: HarnessBuildItemView): ListRowData => ({
    id: build.id,
    title: build.title,
    description: build.summary,
    ...badgesOf(build),
    detail: <Text tone="muted">{`${build.proved} · ${build.practising}`}</Text>,
    ...(build.keys === "" ? {} : { meta: { text: build.keys } }),
    href: build.href,
})

/** Draws the builds of part 1 as one flat list, each with its e2e and stage counts. */
export const HarnessBuildsBase = (props: HarnessBuildsBaseProps) => {
    const { header, slot, slotLabels, labels, filter, tabs, pageNotice, pageEmpty } = props.props
    const { isLoading } = slotFrameOf(slot, props.props.placeholder)
    if (pageNotice !== undefined) {
        return (
            <Page measure="reading" header={header}>
                <EmptyNotice scope="page" isError {...pageNotice} />
            </Page>
        )
    }
    if (pageEmpty !== undefined) {
        return (
            <Page measure="reading" header={header}>
                <EmptyNotice scope="page" {...pageEmpty} actionEndArrow />
            </Page>
        )
    }
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            <SlotView
                slot={slot}
                placeholder={props.props.placeholder}
                labels={slotLabels}
                render={(builds, loading) => (
                    <Section
                        kind="list"
                        title={labels.listTitle}
                        headingLevel={2}
                        count={builds.length}
                        isLoading={loading}
                        filter={
                            <Tabs
                                kind="filter"
                                label={labels.filterLabel}
                                items={tabs.map((tab) => ({
                                    id: tab.id,
                                    label: tab.label,
                                    count: tab.count,
                                }))}
                                selectedKey={filter}
                                onSelect={props.on.filter}
                            />
                        }
                        items={builds.map((build) => rowOf(build))}
                        empty={
                            <EmptyNotice
                                mark="none"
                                message={labels.noMatch}
                                actionLabel={labels.clearFilter}
                                actionVariant="border"
                                onAction={() => props.on.filter("all")}
                            />
                        }
                    />
                )}
            />
        </Page>
    )
}
