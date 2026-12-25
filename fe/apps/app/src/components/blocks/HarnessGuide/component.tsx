import {
    Accordion,
    Alert,
    CopyField,
    DescriptionList,
    EmptyNotice,
    Page,
    Section,
    Stack,
    Tabs,
    type ListRowData,
} from "@starci/grammar/common"
import { DocReader, DocSections, SlotView, StateMark } from "@starci-next/ui"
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
    /** The failing conditions this guide fixes: they stand above the guide, not here. */
    readonly fixing: HarnessGuideDoctorView["probes"]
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
                        <Tabs
                            appearance="primary"
                            label={common.toolLabel}
                            items={toolOptions}
                            selectedKey={props.view.tool}
                            onSelect={props.guide.on.chooseTool}
                        />
                    ),
                },
            ]}
        />
    )
}

/** What the notice above the guide draws from: the failing conditions this guide fixes. */
interface FixingNoticeProps {
    readonly probes: HarnessGuideDoctorView["probes"]
    readonly isLoading: boolean
}

/** The failing conditions this guide fixes, above the guide: each leads down to the section that shows its fix. */
const FixingNotice = (props: FixingNoticeProps) => (
    <Stack gap="row">
        {props.probes.map((probe) => (
            <Alert
                key={probe.id}
                tone="negative"
                urgency="polite"
                title={probe.headline}
                {...(probe.detail === "" ? {} : { description: probe.detail })}
                isLoading={props.isLoading}
                {...(probe.fixHref === "" ? {} : { action: { label: probe.fixLabel, href: probe.fixHref } })}
            />
        ))}
    </Stack>
)

/**
 * The rest of the doctor result of the guide's tool, after the guide: the other failing conditions with their fixes, in sight,
 * then folded in one row the command that checks again and how the other conditions stand.
 */
const DoctorPanel = (props: DoctorPanelProps) => {
    const { labels, common } = props.guide.props
    const fixedHere = new Set(props.fixing.map((probe) => probe.id))
    const failing = props.view.probes.filter((probe) => probe.isFailing && !fixedHere.has(probe.id))
    const others = props.view.probes.filter((probe) => !probe.isFailing)
    const summary = [props.view.probes.length === 0 ? "" : props.view.summary, props.view.ranAt]
        .filter((part) => part !== "")
        .join(" · ")
    return (
        <Stack gap="row">
            {failing.length === 0 ? null : <FixingNotice probes={failing} isLoading={props.isLoading} />}
            <Accordion
                label={labels.doctorTitle}
                items={[
                    {
                        id: "doctor",
                        title: labels.doctorTitle,
                        summary,
                        content: (
                            <Stack gap="section">
                                {props.view.probes.length === 0 ? (
                                    <EmptyNotice mark="none" message={labels.doctorEmpty} />
                                ) : null}
                                <CopyField
                                    label={labels.doctorCommandLabel}
                                    description={labels.doctorCommandDescription}
                                    value={props.view.command}
                                    copyLabel={common.copy.copy}
                                    copiedLabel={common.copy.copied}
                                    copyErrorLabel={common.copy.copyError}
                                    isLoading={props.isLoading}
                                />
                                {others.length === 0 ? null : (
                                    <DescriptionList
                                        layout="stacked"
                                        isDivided
                                        items={others.map((probe) => ({
                                            id: probe.id,
                                            term: probe.title,
                                            description: <StateMark state={probe.state} label={probe.outcome} />,
                                        }))}
                                    />
                                )}
                            </Stack>
                        ),
                    },
                ]}
            />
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
                                view.fixing.length === 0 ? null : (
                                    <FixingNotice probes={view.fixing} isLoading={loading} />
                                )
                            }
                            after={
                                <>
                                    <DoctorPanel
                                        view={view.doctor}
                                        fixing={view.fixing}
                                        guide={props}
                                        isLoading={loading}
                                    />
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
