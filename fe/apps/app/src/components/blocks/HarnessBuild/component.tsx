import type { ReactNode } from "react"
import {
    Alert,
    Badge,
    Button,
    CopyField,
    DataTable,
    Accordion,
    Heading,
    Input,
    Page,
    Section,
    Stack,
    Switch,
    Terminal,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { RichMarkdown, SlotView } from "@starci-next/ui"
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
    badges: [{ label: stage.outcome, tone: stage.tone }],
    meta: { text: stage.count },
    href: stage.href,
    ...(stage.isSelected ? { state: "informative" as const } : {}),
})

const CasesRegion = (props: RegionProps) => {
    const { labels, isOnlyOpen } = props.screen.props
    const rows: ReadonlyArray<CellsRow> = props.view.selected.cases
        .filter((each) => !isOnlyOpen || each.isOpen)
        .map((each) => ({
            id: each.id,
            cells: {
                case: <Text>{each.title}</Text>,
                outcome: <Badge tone={each.tone}>{each.outcome}</Badge>,
                detail: <Text tone="muted">{each.detail}</Text>,
            },
        }))
    return (
        <Section
            title={labels.casesTitle}
            headingLevel={2}
            count={props.view.selected.cases.length}
            fact={props.view.selected.count}
            isLoading={props.isLoading}
        >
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
                        { id: "detail", label: labels.detailColumn, hideBelow: "tablet" },
                    ]}
                    rows={rows}
                    renderCell={(row, columnId) => row.cells[columnId]}
                    emptyContent={<Text tone="muted">{labels.casesEmpty}</Text>}
                />
            </Stack>
        </Section>
    )
}

const GuideRegion = (props: RegionProps) => {
    const { labels, common } = props.screen.props
    const { selected } = props.view
    const fullSteps = selected.steps.slice(0, STEPS_IN_FULL)
    const extraSteps = selected.steps.slice(STEPS_IN_FULL)
    return (
        <Stack gap="region">
            <Terminal title={labels.logTitle} lines={selected.log} isLoading={props.isLoading} />
            <Section title={labels.stepsTitle} headingLevel={2} count={selected.steps.length} isLoading={props.isLoading}>
                {selected.isLocked ? (
                    <Alert tone="informative" title={labels.lockedTitle} description={labels.lockedText} />
                ) : (
                    <Stack gap="inline">
                        {fullSteps.map((step, index) => (
                            <Stack key={step.id} gap="identity">
                                <Heading level={3} isLoading={props.isLoading}>
                                    {`${index + 1}. ${step.title}`}
                                </Heading>
                                <RichMarkdown source={step.markdown} labels={common.markdown} isLoading={props.isLoading} />
                            </Stack>
                        ))}
                        {extraSteps.length === 0 ? null : (
                            <Accordion
                                allowsMultipleExpanded
                                label={props.screen.on.moreStepsLabel(extraSteps.length)}
                                items={extraSteps.map((step, index) => ({
                                    id: step.id,
                                    title: `${index + STEPS_IN_FULL + 1}. ${step.title}`,
                                    content: <RichMarkdown source={step.markdown} labels={common.markdown} />,
                                }))}
                            />
                        )}
                    </Stack>
                )}
            </Section>
        </Stack>
    )
}

const RepoRegion = (props: RegionProps) => {
    const { labels, common, repository, isBinding, isBindFailed } = props.screen.props
    const { repository: bound } = props.view
    const bindError = isBindFailed ? labels.repoFailed : undefined
    return (
        <Section
            title={labels.repoTitle}
            headingLevel={2}
            fact={bound.isBound ? labels.repoBound : labels.repoUnbound}
            caption={labels.repoText}
            isLoading={props.isLoading}
        >
            <Stack gap="inline">
                <Text tone="muted" isLoading={props.isLoading}>
                    {labels.keysLabel}: {props.view.keys}
                </Text>
                {bound.isBound ? (
                    <>
                        <Text role="label.item" isLoading={props.isLoading}>{bound.name}</Text>
                        <CopyField
                            label={labels.repoAudienceLabel}
                            description={labels.repoAudienceDescription}
                            value={bound.audience}
                            copyLabel={common.copy.copy}
                            copiedLabel={common.copy.copied}
                            copyErrorLabel={common.copy.copyError}
                        />
                    </>
                ) : (
                    <>
                        <Input
                            id="harness-repository"
                            name="repository"
                            label={labels.repoField}
                            placeholder={labels.repoPlaceholder}
                            value={repository}
                            onValueChange={props.screen.on.changeRepository}
                            isInvalid={isBindFailed}
                            errorMessage={bindError}
                            isLoading={props.isLoading}
                        />
                        <Button
                            variant="border"
                            isPending={isBinding}
                            isDisabled={repository.trim() === ""}
                            onPress={props.screen.on.bind}
                        >
                            {labels.repoBind}
                        </Button>
                    </>
                )}
            </Stack>
        </Section>
    )
}

const MainRegion = (props: RegionProps) => {
    const { labels, common } = props.screen.props
    return (
        <Stack gap="region">
            <CopyField
                label={labels.pullLabel}
                description={labels.pullDescription}
                value={props.view.pullCommand}
                copyLabel={common.copy.copy}
                copiedLabel={common.copy.copied}
                copyErrorLabel={common.copy.copyError}
                isLoading={props.isLoading}
            />
            <RepoRegion {...props} />
            <Section
                title={props.view.selected.title}
                headingLevel={2}
                fact={props.view.selected.outcome}
                caption={props.view.selected.summary}
                isLoading={props.isLoading}
            >
                <Text tone="muted" isLoading={props.isLoading}>
                    {props.view.selected.position}
                </Text>
            </Section>
            <CasesRegion {...props} />
            <GuideRegion {...props} />
        </Stack>
    )
}

/** Draws one build of part 1: stages, pull command, repository binding, cases, log, and step guide. */
export const HarnessBuildBase = (props: HarnessBuildBaseProps) => {
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page
            isLoading={isLoading}
            header={{
                ...props.props.header,
                ...(props.props.backLabel === ""
                    ? {}
                    : {
                          actions: (
                              <Button variant="border" href={props.props.backHref}>
                                  {props.props.backLabel}
                              </Button>
                          ),
                      }),
            }}
        >
            <SlotView
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                render={(view, loading) => (
                    <Stack gap="region">
                        <Section
                            kind="list"
                            title={props.props.labels.stagesTitle}
                            headingLevel={2}
                            count={view.stages.length}
                            meta={view.ranAt}
                            isLoading={loading}
                            items={view.stages.map((stage) => stageRowOf(stage))}
                            empty={props.props.labels.casesEmpty}
                        />
                        <MainRegion view={view} isLoading={loading} screen={props} />
                    </Stack>
                )}
            />
        </Page>
    )
}
