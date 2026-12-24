import {
    Accordion,
    DescriptionList,
    EmptyNotice,
    Page,
    Section,
    Select,
    Stack,
    type ListRowData,
} from "@starci/grammar/common"
import { DocReader, DocSections, DoctorCheck, SlotView, StateMark } from "@starci-next/ui"
import {
    slotFrameOf,
    type HarnessGuideBaseProps,
    type HarnessGuideDoctorView,
    type HarnessGuideNavItem,
    type HarnessGuidePageView,
} from "@/modules/types"

interface ToolRowProps {
    readonly view: HarnessGuidePageView
    readonly guide: HarnessGuideBaseProps
    readonly isLoading: boolean
}

interface DoctorPanelProps {
    readonly view: HarnessGuideDoctorView
    readonly guide: HarnessGuideBaseProps
    readonly isLoading: boolean
}

const ToolRow = (props: ToolRowProps) => {
    const { labels, common, toolOptions } = props.guide.props
    return (
        <Section
            kind="list"
            layout="settings"
            ariaLabel={labels.toolTitle}
            isLoading={props.isLoading}
            empty={null}
            items={[
                {
                    id: "tool",
                    title: labels.toolTitle,
                    description: labels.toolDescription,
                    control: (
                        <Select
                            label={common.toolLabel}
                            isLabelHidden
                            appearance="compact"
                            options={toolOptions}
                            value={props.view.tool}
                            onValueChange={(tool) => {
                                if (tool !== null) props.guide.on.chooseTool(tool)
                            }}
                        />
                    ),
                },
            ]}
        />
    )
}

/** The doctor result of the guide's tool: what fails is open with its fix; the other probes wait in one closed row. */
const DoctorPanel = (props: DoctorPanelProps) => {
    const { labels, common } = props.guide.props
    const failing = props.view.probes.filter((probe) => probe.isFailing)
    const others = props.view.probes.filter((probe) => !probe.isFailing)
    return (
        <Stack gap="section">
            <Section
                title={labels.doctorTitle}
                headingLevel={2}
                {...(props.view.probes.length === 0 ? {} : { fact: props.view.summary })}
                {...(props.view.ranAt === "" ? {} : { caption: props.view.ranAt })}
                isLoading={props.isLoading}
            >
                <DoctorCheck
                    failing={failing}
                    command={props.view.command}
                    labels={labels}
                    copy={common.copy}
                    isLoading={props.isLoading}
                />
            </Section>
            {props.view.probes.length === 0 ? <EmptyNotice mark="none" message={labels.doctorEmpty} /> : null}
            {others.length === 0 ? null : (
                <Accordion
                    label={labels.doctorTitle}
                    items={[
                        {
                            id: "others",
                            title: props.view.isEveryCondition ? labels.conditionsTitle : labels.doctorOthersTitle,
                            summary: props.view.othersSummary,
                            content: (
                                <DescriptionList
                                    layout="stacked"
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

const navRowOf = (guide: HarnessGuideNavItem): ListRowData => ({
    id: guide.id,
    title: guide.title,
    href: guide.href,
    ...(guide.isCurrent ? { isCurrent: true } : {}),
})

/** Draws one guide of part 2 as a document of one read: guides nav, markdown sections, and outline with doctor panel. */
export const HarnessGuideBase = (props: HarnessGuideBaseProps) => {
    const { labels, common, guides, header, pageNotice } = props.props
    const navItems = guides.map((guide) => navRowOf(guide))
    const { guide } = props.props
    // What the doctor finds wrong stands first, above the guide.
    const isFailing = "items" in guide && guide.items.doctor.probes.some((probe) => probe.isFailing)
    const { isLoading, aside } = slotFrameOf(guide, props.props.guidePlaceholder, {
        aside: (view) => view.outline,
        asideFallback: [],
    })
    // A guide that could not be read is the whole page: the title stays, one notice says it once and holds the ways out.
    if (pageNotice !== undefined) {
        return (
            <Page header={header}>
                <EmptyNotice scope="page" isError {...pageNotice} />
            </Page>
        )
    }
    return (
        <Page header={header} isLoading={isLoading}>
            <DocReader
                navTitle={labels.navTitle}
                navEmpty={labels.navEmpty}
                nav={navItems}
                outlineTitle={labels.outlineTitle}
                outline={aside}
                isLoading={isLoading}
            >
                <SlotView
                    slot={props.props.guide}
                    placeholder={props.props.guidePlaceholder}
                    labels={props.props.slotLabels}
                    onRetry={props.on.retryGuide}
                    render={(view, loading) => (
                        <DocSections
                            sections={view.sections}
                            labels={common.markdown}
                            isLoading={loading}
                            lead={
                                isFailing ? <DoctorPanel view={view.doctor} guide={props} isLoading={loading} /> : null
                            }
                            after={
                                <>
                                    {isFailing ? null : (
                                        <DoctorPanel view={view.doctor} guide={props} isLoading={loading} />
                                    )}
                                    <ToolRow view={view} guide={props} isLoading={loading} />
                                </>
                            }
                        />
                    )}
                />
            </DocReader>
        </Page>
    )
}
