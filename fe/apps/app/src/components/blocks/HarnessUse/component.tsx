import {
    Accordion,
    Alert,
    CopyField,
    DescriptionList,
    EmptyNotice,
    Link,
    Page,
    RadioGroup,
    Section,
    Stack,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { AgentsGlyph, SlotView, StateMark } from "@starci-next/ui"
import type {
    HarnessGuideItemView,
    HarnessMachineView,
    HarnessProbeItemView,
    HarnessUseBaseProps,
    HarnessVerdictView,
} from "@/modules/types"

interface RegionProps<View> {
    readonly view: View
    readonly isLoading: boolean
    readonly screen: HarnessUseBaseProps
}

interface VerdictProps {
    readonly verdict: HarnessVerdictView
    readonly isLoading: boolean
}

const guideRowOf = (guide: HarnessGuideItemView): ListRowData => ({
    id: guide.slug,
    title: guide.title,
    description: guide.summary,
    href: guide.href,
})

/**
 * A failing condition besides the first, as a fact: its reason, then the link to the guide that fixes it when there is one. Every
 * condition has the same shape, so one with a guide never stands as a pressable row beside one without.
 */
const failingFactOf = (probe: HarnessProbeItemView) => ({
    id: probe.id,
    term: probe.title,
    description: (
        <Stack gap="identity">
            {probe.detail === "" ? null : <Text>{probe.detail}</Text>}
            {probe.fixHref === "" ? null : (
                <Link href={probe.fixHref} variant="head">
                    {probe.fixLabel}
                </Link>
            )}
        </Stack>
    ),
})

/** What the check says first, with the page's one primary button when there is a guide to follow. */
const Verdict = ({ verdict, isLoading }: VerdictProps) => (
    <Alert
        tone={verdict.tone}
        urgency="polite"
        title={verdict.title}
        {...(verdict.description === "" ? {} : { description: verdict.description })}
        {...(verdict.fixHref === "" ? {} : { action: { label: verdict.fixLabel, href: verdict.fixHref } })}
        isLoading={isLoading}
    />
)

/** The learner's machine: the condition to fix, the command that checks again, then the conditions that need nothing, folded. */
const MachineRegion = ({ view, isLoading, screen }: RegionProps<HarnessMachineView>) => {
    const { labels, common } = screen.props
    const othersTitle = view.isEveryCondition ? labels.conditionsTitle : labels.doctorOthersTitle
    return (
        <Stack gap="section">
            {view.verdict === undefined ? (
                <EmptyNotice mark="none" message={labels.doctorEmpty} />
            ) : (
                <Verdict verdict={view.verdict} isLoading={isLoading} />
            )}
            {view.alsoFailing.length === 0 ? null : (
                <Section title={labels.alsoFailingTitle} headingLevel={2}>
                    <DescriptionList isDivided items={view.alsoFailing.map((probe) => failingFactOf(probe))} />
                </Section>
            )}
            <CopyField
                label={view.commandLabel}
                description={view.commandDescription}
                value={view.command}
                copyLabel={common.copy.copy}
                copiedLabel={common.copy.copied}
                copyErrorLabel={common.copy.copyError}
                isLoading={isLoading}
            />
            {view.others.length === 0 ? null : (
                <Accordion
                    label={othersTitle}
                    items={[
                        {
                            id: "others",
                            title: othersTitle,
                            summary: view.othersSummary,
                            content: (
                                <DescriptionList
                                    isDivided
                                    items={view.others.map((probe) => ({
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

const GuidesRegion = ({ view, isLoading, screen }: RegionProps<ReadonlyArray<HarnessGuideItemView>>) => (
    <Section
        kind="list"
        title={screen.props.labels.guidesTitle}
        headingLevel={2}
        isLoading={isLoading}
        items={view.map((guide) => guideRowOf(guide))}
        empty={<EmptyNotice mark="none" message={screen.props.labels.guidesEmpty} />}
    />
)

const Regions = (screen: HarnessUseBaseProps) => {
    const { props: data, on } = screen
    return (
        <>
            <SlotView
                slot={data.machine}
                forbidden="hide"
                placeholder={data.machinePlaceholder}
                labels={data.slotLabels}
                onRetry={on.retryMachine}
                render={(view, isLoading) => <MachineRegion view={view} isLoading={isLoading} screen={screen} />}
            />
            <SlotView
                slot={data.guides}
                placeholder={data.guidesPlaceholder}
                labels={data.slotLabels}
                onRetry={on.retryGuides}
                render={(view, isLoading) => <GuidesRegion view={view} isLoading={isLoading} screen={screen} />}
            />
            <Link href={data.trialsHref} variant="head">
                {data.labels.trialsLink}
            </Link>
        </>
    )
}

/**
 * Draws part 2: the tool, whether the learner's machine is ready and what to fix, the guides, then the way to the trials. A tool the
 * server has nothing for says so once.
 */
export const HarnessUseBase = (props: HarnessUseBaseProps) => {
    const { props: data, on } = props
    return (
        <Page measure="reading" header={data.header}>
            <RadioGroup
                label={data.common.toolLabel}
                options={data.toolOptions}
                value={data.tool}
                onValueChange={on.chooseTool}
            />
            {data.nothing === undefined ? (
                <Regions {...props} />
            ) : (
                <EmptyNotice
                    scope="page"
                    media={{ icon: AgentsGlyph }}
                    message={data.nothing.message}
                    description={data.nothing.description}
                    actionLabel={data.nothing.actionLabel}
                    onAction={() => {
                        if (data.nothing !== undefined) on.chooseTool(data.nothing.otherTool)
                    }}
                    secondary={{ label: data.labels.trialsLink, href: data.trialsHref }}
                />
            )}
        </Page>
    )
}
