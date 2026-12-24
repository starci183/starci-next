import type { ReactNode } from "react"
import {
    Accordion,
    Alert,
    CopyField,
    DataTable,
    EmptyNotice,
    Heading,
    Page,
    Section,
    Stack,
    Switch,
    Terminal,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { HarnessRepositoryDialog, HarnessRepositorySetting, RichMarkdown, SlotView, StateMark } from "@starci-next/ui"
import {
    slotFrameOf,
    type HarnessBuildBaseProps,
    type HarnessBuildScreenView,
    type HarnessStageItemView,
} from "@/modules/types"

interface RegionProps {
    readonly view: HarnessBuildScreenView
    readonly isLoading: boolean
    readonly screen: HarnessBuildBaseProps
}

type CellsRow = { readonly id: string; readonly cells: Readonly<Record<string, ReactNode>> }

const STEPS_IN_FULL = 3

const stageRowOf = (stage: HarnessStageItemView): ListRowData => ({
    id: stage.id,
    title: stage.title,
    description: stage.summary,
    ...(stage.state === undefined ? {} : { badges: [{ label: stage.outcome, state: stage.state }] }),
    meta: { text: stage.state === undefined ? `${stage.outcome} · ${stage.count}` : stage.count },
    href: stage.href,
    ...(stage.isSelected ? { isCurrent: true } : {}),
})

const CasesRegion = (props: RegionProps) => {
    const { labels, isOnlyOpen } = props.screen.props
    const cases = props.view.selected.cases.filter((each) => !isOnlyOpen || each.isOpen)
    const hasDetail = props.isLoading || cases.some((each) => each.detail !== "")
    const rows: ReadonlyArray<CellsRow> = cases.map((each) => ({
        id: each.id,
        cells: {
            case: <Text>{each.title}</Text>,
            outcome: <StateMark state={each.state} label={each.outcome} />,
            detail: <Text tone="muted">{each.detail}</Text>,
        },
    }))
    return (
        <Stack gap="inline">
            <Switch
                label={labels.onlyOpenLabel}
                description={labels.onlyOpenDescription}
                isSelected={isOnlyOpen}
                onSelectedChange={props.screen.on.setOnlyOpen}
                isLoading={props.isLoading}
            />
            <DataTable
                label={labels.casesTitle}
                isLoading={props.isLoading}
                columns={[
                    { id: "case", label: labels.caseColumn },
                    { id: "outcome", label: labels.outcomeColumn, width: "fit" },
                    // a column with nothing in any row is not drawn
                    ...(rows.length === 0 || hasDetail ? [{ id: "detail", label: labels.detailColumn }] : []),
                ]}
                rows={rows}
                renderCell={(row, columnId) => row.cells[columnId]}
                emptyContent={<EmptyNotice mark="none" message={labels.casesEmpty} />}
            />
        </Stack>
    )
}

interface GuideStepProps extends RegionProps {
    readonly index: number
}

/** One step of the guide: its number and name, then what to do. */
const GuideStep = (props: GuideStepProps) => {
    const step = props.view.selected.steps[props.index]
    if (step === undefined) return null
    return (
        <Stack gap="identity">
            <Heading level={3} isLoading={props.isLoading}>
                {`${props.index + 1}. ${step.title}`}
            </Heading>
            <RichMarkdown
                source={step.markdown}
                labels={props.screen.props.common.markdown}
                isLoading={props.isLoading}
            />
        </Stack>
    )
}

/** The guide of the stage: the first steps in full, a section step apart so a code block stays with its own step, the rest closed. */
const GuideRegion = (props: RegionProps) => {
    const { labels, common } = props.screen.props
    const { selected } = props.view
    const laterSteps = selected.isLocked ? [] : selected.steps.slice(1, STEPS_IN_FULL)
    const extraSteps = selected.isLocked ? [] : selected.steps.slice(STEPS_IN_FULL)
    return (
        <Stack gap="section">
            <Section
                title={labels.stepsTitle}
                headingLevel={2}
                count={selected.steps.length}
                isLoading={props.isLoading}
            >
                {selected.isLocked ? (
                    <Alert tone="informative" title={labels.lockedTitle} description={labels.lockedText} />
                ) : (
                    <GuideStep {...props} index={0} />
                )}
            </Section>
            {laterSteps.map((step, index) => (
                <GuideStep key={step.id} {...props} index={index + 1} />
            ))}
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
        <Stack gap="identity">
            <CopyField
                label={labels.pullLabel}
                description={labels.pullDescription}
                value={props.view.pullCommand}
                copyLabel={common.copy.copy}
                copiedLabel={common.copy.copied}
                copyErrorLabel={common.copy.copyError}
                isLoading={props.isLoading}
            />
            {props.view.keys === "" ? null : (
                <Text tone="muted">
                    {labels.keysLabel}: {props.view.keys}
                </Text>
            )}
        </Stack>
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
            <Section title={view.selected.title} headingLevel={2} meta={view.selected.position} isLoading={isLoading}>
                <CasesRegion {...props} />
            </Section>
            <GuideRegion {...props} />
            <HarnessRepositorySetting
                title={labels.repoTitle}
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
            <Page header={header}>
                <EmptyNotice scope="page" isError {...pageNotice} />
            </Page>
        )
    }
    return (
        <Page header={header} isLoading={isLoading}>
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
