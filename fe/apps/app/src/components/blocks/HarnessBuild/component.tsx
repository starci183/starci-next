import type { ReactNode } from "react"
import {
    Accordion,
    Alert,
    CopyField,
    DataTable,
    EmptyNotice,
    Page,
    Section,
    Stack,
    Tabs,
    Terminal,
    Text,
} from "@starci/grammar/common"
import { HarnessRepositoryDialog, HarnessRepositorySetting, RichMarkdown, SlotView, StateMark } from "@starci-next/ui"
import {
    slotFrameOf,
    stageRowOf,
    type HarnessBuildBaseProps,
    type HarnessBuildScreenView,
} from "@/modules/types"

interface RegionProps {
    readonly view: HarnessBuildScreenView
    readonly isLoading: boolean
    readonly screen: HarnessBuildBaseProps
}

type CellsRow = { readonly id: string; readonly cells: Readonly<Record<string, ReactNode>> }

const STEPS_IN_FULL = 3

const CasesRegion = (props: RegionProps) => {
    const { labels, isOnlyOpen } = props.screen.props
    const cases = props.view.selected.cases.filter((each) => !isOnlyOpen || each.isOpen)
    const { why } = props.view.selected
    const rows: ReadonlyArray<CellsRow> = cases.map((each) => ({
        id: each.id,
        cells: {
            case: <Text>{each.title}</Text>,
            outcome: <StateMark state={each.state} label={each.outcome} />,
        },
    }))
    return (
        <Stack gap="inline">
            {why === "" ? null : (
                <Alert tone="negative" title={labels.whyTitle} description={why} isLoading={props.isLoading} />
            )}
            <DataTable
                label={labels.casesTitle}
                isLoading={props.isLoading}
                columns={[
                    { id: "case", label: labels.caseColumn },
                    { id: "outcome", label: labels.outcomeColumn, width: "fit" },
                ]}
                rows={rows}
                renderCell={(row, columnId) => row.cells[columnId]}
                emptyContent={
                    isOnlyOpen && props.view.selected.cases.length > 0 ? (
                        <EmptyNotice
                            mark="none"
                            message={labels.casesAllGreen}
                            actionLabel={labels.showAllCases}
                            actionVariant="border"
                            onAction={() => props.screen.on.setOnlyOpen(false)}
                        />
                    ) : (
                        <EmptyNotice mark="none" message={labels.casesEmpty} />
                    )
                }
            />
        </Stack>
    )
}

/** Narrows the case table to the cases that are not green yet, or shows them all. */
const CasesFilter = (props: Pick<RegionProps, "screen">) => {
    const { labels, isOnlyOpen } = props.screen.props
    return (
        <Tabs
            kind="filter"
            label={labels.filterLabel}
            items={[
                { id: "all", label: labels.filterAll },
                { id: "open", label: labels.filterOpen },
            ]}
            selectedKey={isOnlyOpen ? "open" : "all"}
            onSelect={(key) => props.screen.on.setOnlyOpen(key === "open")}
        />
    )
}

/** The guide of the stage: the first steps in full as numbered rows, each with its own text and code, the rest closed. */
const GuideRegion = (props: RegionProps) => {
    const { labels, common } = props.screen.props
    const { selected } = props.view
    const extraSteps = selected.isLocked ? [] : selected.steps.slice(STEPS_IN_FULL)
    return (
        <Stack gap="section">
            {selected.isLocked ? (
                <Section
                    title={labels.stepsTitle}
                    headingLevel={2}
                    count={selected.steps.length}
                    isLoading={props.isLoading}
                >
                    <EmptyNotice mark="none" message={labels.lockedTitle} description={labels.lockedText} />
                </Section>
            ) : (
                <Section
                    kind="list"
                    title={labels.stepsTitle}
                    headingLevel={2}
                    count={selected.steps.length}
                    isLoading={props.isLoading}
                    items={selected.steps.slice(0, STEPS_IN_FULL).map((step, index) => ({
                        id: step.id,
                        title: step.title,
                        leading: { step: index + 1 },
                        detail: (
                            <RichMarkdown source={step.markdown} labels={common.markdown} isLoading={props.isLoading} />
                        ),
                    }))}
                    empty={null}
                />
            )}
            {extraSteps.length === 0 ? null : (
                <Accordion
                    allowsMultipleExpanded
                    label={props.screen.on.moreStepsLabel(extraSteps.length)}
                    items={extraSteps.map((step, index) => ({
                        id: step.id,
                        title: step.title,
                        summary: props.screen.on.stepPosition(index + STEPS_IN_FULL + 1, selected.steps.length),
                        content: <RichMarkdown source={step.markdown} labels={common.markdown} />,
                    }))}
                />
            )}
        </Stack>
    )
}

/** Whether the build was never run on the learner machine: then pulling the source is the first thing to do and stands open. */
const isNeverRun = (view: HarnessBuildScreenView): boolean => view.ranAt === ""

/** The CLI line that pulls the starter source, with the environment names it needs in the learner's own `.env`. */
const PullCommand = (props: RegionProps) => {
    const { labels, common } = props.screen.props
    return (
        <CopyField
            label={labels.pullLabel}
            description={[
                labels.pullDescription,
                props.view.keys === "" ? "" : `${labels.keysLabel}: ${props.view.keys}.`,
            ]
                .filter((part) => part !== "")
                .join(" ")}
            value={props.view.pullCommand}
            copyLabel={common.copy.copy}
            copiedLabel={common.copy.copied}
            copyErrorLabel={common.copy.copyError}
            isLoading={props.isLoading}
        />
    )
}

/** What supports the build and is read now and then: the source once it was run, the newest log and the audience of the proof. */
const SupportRegion = (props: RegionProps) => {
    const { labels, common } = props.screen.props
    const { repository, selected } = props.view
    return (
        <Accordion
            label={labels.stagesTitle}
            items={[
                ...(isNeverRun(props.view)
                    ? []
                    : [
                          {
                              id: "pull",
                              title: labels.pullLabel,
                              summary: props.view.pullCommand,
                              content: <PullCommand {...props} />,
                          },
                      ]),
                {
                    id: "log",
                    title: labels.logTitle,
                    summary:
                        isNeverRun(props.view) || selected.state === undefined
                            ? selected.outcome
                            : [selected.count, selected.ranAt].filter((part) => part !== "").join(" · "),
                    content: <Terminal title={labels.logTitle} lines={selected.log} />,
                },
                ...(repository.isBound
                    ? [
                          {
                              id: "audience",
                              title: labels.repoAudienceLabel,
                              summary: repository.audience,
                              content: (
                                  <CopyField
                                      label={labels.repoAudienceLabel}
                                      isLabelHidden
                                      description={labels.repoAudienceDescription}
                                      value={repository.audience}
                                      copyLabel={common.copy.copy}
                                      copiedLabel={common.copy.copied}
                                      copyErrorLabel={common.copy.copyError}
                                  />
                              ),
                          },
                      ]
                    : []),
            ]}
        />
    )
}

/** The build once read, or its skeleton: the stages, the stage on screen with its cases and steps, then what supports them. */
const BuildBody = (props: RegionProps) => {
    const { labels } = props.screen.props
    const { view, isLoading } = props
    return (
        <Stack gap="region">
            {isNeverRun(view) ? <PullCommand {...props} /> : null}
            <Section
                kind="list"
                title={labels.stagesTitle}
                headingLevel={2}
                count={view.stages.length}
                meta={view.ranAt}
                isLoading={isLoading}
                items={view.stages.map((stage) => stageRowOf(stage))}
                empty={<EmptyNotice mark="none" message={labels.casesEmpty} />}
            />
            <Section
                title={view.selected.title}
                headingLevel={2}
                meta={view.selected.position}
                isLoading={isLoading}
                filter={<CasesFilter screen={props.screen} />}
            >
                <CasesRegion {...props} />
            </Section>
            <GuideRegion {...props} />
            <HarnessRepositorySetting
                title={view.repository.isBound ? labels.repoBoundTitle : labels.repoTitle}
                description={
                    view.repository.isBound ? `${labels.repoBound} · ${view.repository.name}` : labels.repoUnbound
                }
                isLoading={isLoading}
                bindLabel={labels.repoBind}
                onBind={view.repository.isBound ? undefined : () => props.screen.on.openRepository(true)}
            />
            <SupportRegion {...props} />
        </Stack>
    )
}

/** What the bind dialog says under its field: the field was empty, or the server refused the repository; nothing before a press. */
const bindProblemOf = (
    problem: "missing" | "failed" | undefined,
    labels: Pick<HarnessBuildBaseProps["props"]["labels"], "repoMissing" | "repoFailed">,
): string | undefined => {
    if (problem === undefined) return undefined
    return problem === "missing" ? labels.repoMissing : labels.repoFailed
}

/** Draws one build of part 1; a build that could not be read is the whole page, with the way back to the list. */
export const HarnessBuildBase = (props: HarnessBuildBaseProps) => {
    const { header, slot, placeholder, slotLabels, pageNotice } = props.props
    const { isLoading } = slotFrameOf(slot, placeholder)
    if (pageNotice !== undefined) {
        return (
            <Page measure="reading" header={header}>
                <EmptyNotice scope="page" isError {...pageNotice} />
            </Page>
        )
    }
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            <SlotView
                slot={slot}
                placeholder={placeholder}
                labels={slotLabels}
                render={(view, loading) => <BuildBody view={view} isLoading={loading} screen={props} />}
            />
            <HarnessRepositoryDialog
                labels={props.props.labels}
                repository={props.props.repository}
                isOpen={props.props.isRepositoryOpen}
                isBinding={props.props.isBinding}
                problem={bindProblemOf(props.props.bindProblem, props.props.labels)}
                onOpenChange={props.on.openRepository}
                onRepositoryChange={props.on.changeRepository}
                onBind={props.on.bind}
            />
        </Page>
    )
}
