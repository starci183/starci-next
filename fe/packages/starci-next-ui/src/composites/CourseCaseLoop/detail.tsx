import { Button, Cluster, Code, CopyField, Disclosure, Grid, IconTile, RadioGroup, Stack, Text, TextAction } from "@starci/grammar/common"
import type { ReactNode } from "react"
import { ITEM_TILE } from "../../leaves/Icon"
import { InterviewerQuote, NarrationText, narrationTermsOf, type NarrationTerm } from "../Narration"
import type {
    CourseBeforeAfterLabels,
    CourseCaseBeforeAfterView,
    CourseCaseSideView,
    CourseCaseDetailView,
    CourseCaseLoopLabels,
    CourseCommandView,
    CourseCopyLabels,
    CourseHintLevelView,
    CourseInvariantView,
    CourseRunTimelineView,
    CoursePredictView,
} from "./types"

/** What one command line needs. */
type CommandLineProps = {
    readonly command: CourseCommandView
    readonly copy: CourseCopyLabels
}

/** A command the learner types: its title, what it does and the line to copy. */
export const CommandLine = (props: CommandLineProps) => (
    <Stack gap="inline">
        <Text as="p" role="label.item">
            {props.command.title}
        </Text>
        {props.command.note === "" ? null : <Text tone="muted">{props.command.note}</Text>}
        <CopyField
            label={props.command.title}
            isLabelHidden
            value={props.command.command}
            copyLabel={props.copy.copy}
            copiedLabel={props.copy.copied}
            copyErrorLabel={props.copy.copyFailed}
        />
    </Stack>
)

type ChecksProps = { readonly empty: string; readonly checks: ReadonlyArray<CourseInvariantView> }

/**
 * What a case checks, one line each, lit by the last run. Each line leads with a Grammar `IconTile` status mark (lessons.md §7: a ticked
 * list never draws a bare glyph): held is the green done plate with its check, broken the red error plate with its x, not run yet the
 * grey ring. The mark carries the state, so the line itself is only the check; the state's words are the mark's accessible name.
 */
const Checks = (props: ChecksProps) => (
    <Stack gap="row">
        {props.checks.length === 0 ? (
            <Text as="p">{props.empty}</Text>
        ) : (
            props.checks.map((check) => (
                <Cluster key={check.text} gap="inline" align="center" wrap={false}>
                    <IconTile state={check.state} ariaLabel={check.stateLabel} {...ITEM_TILE} />
                    <Text>
                        <NarrationText text={check.text} terms={[]} />
                    </Text>
                </Cluster>
            ))
        )}
    </Stack>
)

type PartProps = {
    readonly n: number
    readonly title: string
    readonly state: "notRun" | "waiting" | "done"
    readonly body: ReactNode
}

const partToneOf = (state: PartProps["state"]): "success" | "warning" | "neutral" => {
    if (state === "done") return "success"
    return state === "waiting" ? "warning" : "neutral"
}

const Part = (props: PartProps) => (
    <Cluster gap="row" align="start" wrap={false}>
        <IconTile step={props.n} tone={partToneOf(props.state)} {...ITEM_TILE} />
        <Stack gap="inline">
            <Text as="p" role="label.item">
                {props.title}
            </Text>
            {props.body}
        </Stack>
    </Cluster>
)

type SideStepsProps = { readonly steps: ReadonlyArray<string>; readonly tone: "danger" | "success" }

const SideSteps = (props: SideStepsProps) => (
    <Stack gap="row">
        {props.steps.map((step, index) => (
            <Cluster key={step} gap="inline" align="start" wrap={false}>
                <IconTile step={index + 1} tone={props.tone} {...ITEM_TILE} />
                <Text>
                    <NarrationText text={step} terms={[]} />
                </Text>
            </Cluster>
        ))}
    </Stack>
)

type SideLineProps = { readonly label: string; readonly text: string }

/** One labelled line of a side ("Result: …"): the label as the item label, the words as narration. */
const SideLine = (props: SideLineProps) =>
    props.text === "" ? null : (
        <Text as="p">
            {`${props.label}: `}
            <NarrationText text={props.text} terms={[]} />
        </Text>
    )

type OutcomeLineProps = { readonly text: string }

/** What a side costs or gains, one body line of narration (the body role, like the steps: never the reading size inside a case). */
const OutcomeLine = (props: OutcomeLineProps) =>
    props.text === "" ? null : (
        <Text as="p">
            <NarrationText text={props.text} terms={[]} />
        </Text>
    )

/** What one column of the before-and-after comparison needs. */
type SideColumnProps = {
    readonly title: string
    readonly side: CourseCaseSideView
    readonly isAfter: boolean
    readonly labels: CourseBeforeAfterLabels
}

/**
 * One column of the comparison: its title led by Grammar's round 20 state mark (the red error plate before the fix, the green done plate
 * after it), the numbered steps in the same tone, the result, then, after the fix, what it gains. Once the case is revealed this column
 * is where the "before" steps live, and what they cost is told once, in "Chua sua thi hong" just above (owner 2026-11-28: the damage
 * line is never repeated here).
 */
const SideColumn = (props: SideColumnProps) => (
    <Stack gap="row">
        <Cluster gap="inline" align="center" wrap={false}>
            <IconTile state={props.isAfter ? "done" : "error"} {...ITEM_TILE} />
            <Text as="p" role="label.item">
                {props.title}
            </Text>
        </Cluster>
        <SideSteps steps={props.side.steps} tone={props.isAfter ? "success" : "danger"} />
        <SideLine label={props.labels.resultLabel} text={props.side.result} />
        {props.isAfter ? <SideLine label={props.labels.gainLabel} text={props.side.outcome} /> : null}
    </Stack>
)

type FixBodyProps = { readonly view: CourseCaseBeforeAfterView; readonly labels: CourseBeforeAfterLabels }

/**
 * What "Sua the nao" holds once the case is revealed (green once, or the solution opened): how the fix goes, the system before and after
 * it side by side, and the idea the case proves as Grammar's quote block, its words plain. Until then the one muted line that says when
 * it opens. The two sides are Grammar's two-column card grid at the tile floor: the
 * part's column at the reading measure (about 30rem) holds two tracks, and only a phone-narrow column (under two 9rem tracks) stacks them,
 * where the pair grid's 33.5rem floor would stack them on every screen.
 */
const FixBody = (props: FixBodyProps) => {
    const { view, labels } = props
    if (view.after === undefined) return <Text tone="muted">{labels.fixLocked}</Text>
    return (
        <Stack gap="row">
            {view.fix === "" ? null : (
                <Text as="p">
                    <NarrationText text={view.fix} terms={[]} />
                </Text>
            )}
            <Grid kind="cards" columns={2} size="tile" align="start">
                <SideColumn title={labels.beforeTitle} side={view.before} isAfter={false} labels={labels} />
                <SideColumn title={labels.afterTitle} side={view.after} isAfter labels={labels} />
            </Grid>
            {view.idea === "" ? null : <InterviewerQuote quote={view.idea} source={labels.ideaTitle} />}
        </Stack>
    )
}

/** What the prediction of a case needs. */
type PredictBlockProps = {
    readonly predict: CoursePredictView
    readonly skip: string
    readonly onPick: (optionId: string) => void
    readonly onSkip: () => void
}

/**
 * The question a case asks before its first run: the options as rows (choosing one stores it at once) and a quiet "Bo qua" that never
 * blocks the run command under it. Once chosen it is one line, and after the run the guess against the real outcome with its why.
 */
const PredictBlock = (props: PredictBlockProps) => {
    const { predict } = props
    if (predict.mode !== "ask") {
        return (
            <Stack gap="identity">
                <Text as="p">{predict.summary}</Text>
                {predict.why === "" ? null : (
                    <Text as="p" tone="muted">
                        <NarrationText text={predict.why} terms={[]} />
                    </Text>
                )}
            </Stack>
        )
    }
    return (
        <Stack gap="inline">
            <Text as="p">{predict.question}</Text>
            <RadioGroup
                label={predict.question}
                isLabelHidden
                appearance="rows"
                isDisabled={predict.isPending}
                options={predict.options.map((option) => ({ value: option.id, label: option.label }))}
                value={null}
                onValueChange={props.onPick}
            />
            <Stack gap="identity" align="start">
                <TextAction appearance="muted" size="sm" isDisabled={predict.isPending} onPress={props.onSkip}>
                    {props.skip}
                </TextAction>
            </Stack>
        </Stack>
    )
}

type RunTimelineProps = { readonly view: CourseRunTimelineView }

/**
 * "What just happened": what the lab logged during the newest red run, one line per event in time order. Each line leads with Grammar's round
 * 20 step tile (its order; the danger tone on the line where the condition broke), then the service as code and what happened; the small
 * line under it carries the time, the kind, the money and the status. Collapsible, open by default: it is what the red run teaches.
 */
const RunTimeline = (props: RunTimelineProps) => (
    // Open at first: the story is what a red run teaches; the learner may fold it. (A Disclosure inside the case’s Accordion panel stayed
    // shut until Grammar 0.64.12 stood it outside the Accordion’s group state; the dev overlay carries that, prod needs the public release.)
    <Disclosure
        kind="quiet"
        headingLevel={4}
        defaultExpanded
        title={props.view.title}
        body={
            <Stack gap="row">
                {props.view.events.map((event, index) => (
                    <Cluster key={event.id} gap="inline" align="start" wrap={false}>
                        <IconTile step={index + 1} tone={event.isBroken === true ? "danger" : "neutral"} {...ITEM_TILE} />
                        <Stack gap="identity">
                            <Text as="p" isStrong={event.isBroken === true}>
                                {event.service === "" ? null : <Code>{event.service}</Code>}
                                {event.service === "" ? "" : " "}
                                {event.text}
                            </Text>
                            <Text as="p" role="caption" tone="muted">
                                {event.meta}
                            </Text>
                        </Stack>
                    </Cluster>
                ))}
            </Stack>
        }
    />
)

/** What the hint ladder needs. */
type HintLadderProps = {
    readonly levels: ReadonlyArray<CourseHintLevelView>
    /** The keywords each opened level marks, by level (the case is one section). */
    readonly marks: ReadonlyMap<number, ReadonlyArray<NarrationTerm>>
    readonly labels: CourseCaseLoopLabels
    readonly onOpen: (level: number) => void
}

type NextHintActionProps = {
    readonly next: CourseHintLevelView | undefined
    readonly labels: CourseCaseLoopLabels
    readonly onOpen: (level: number) => void
}

const NextHintAction = (props: NextHintActionProps) => {
    const { next } = props
    if (next === undefined) return null
    if (next.lockedNote !== "") return <Text tone="muted">{next.lockedNote}</Text>
    return (
        <Stack gap="identity" align="start">
            <Button variant="border" isPending={next.isOpening} onPress={() => props.onOpen(next.level)}>
                {props.labels.openHint(next.level)}
            </Button>
        </Stack>
    )
}

/** The hint ladder: each opened level a disclosure (open by default), then the one button that opens the next level. */
const HintLadder = (props: HintLadderProps) => {
    const next = props.levels.find((each) => each.isNext)
    return (
        <Stack gap="inline">
            {props.levels
                .filter((each) => each.isOpen)
                .map((each) => (
                    <Disclosure
                        key={each.level}
                        kind="quiet"
                        headingLevel={4}
                        defaultExpanded
                        title={each.title}
                        body={
                            <Text as="p">
                                <NarrationText text={each.text} terms={props.marks.get(each.level) ?? []} />
                            </Text>
                        }
                    />
                ))}
            <NextHintAction next={next} labels={props.labels} onOpen={props.onOpen} />
        </Stack>
    )
}

type CaseFixPartProps = {
    readonly beforeAfter: CourseCaseBeforeAfterView | undefined
    readonly labels: CourseBeforeAfterLabels
}

const CaseFixPart = (props: CaseFixPartProps) => {
    const { beforeAfter, labels } = props
    if (beforeAfter === undefined) return null
    if (beforeAfter.isShort === true) {
        return (
            <Part
                n={4}
                title={labels.ideaTitle}
                state="done"
                body={
                    <Text as="p">
                        <NarrationText text={beforeAfter.idea} terms={[]} />
                    </Text>
                }
            />
        )
    }
    return (
        <Part
            n={4}
            title={labels.fixTitle}
            state={beforeAfter.after === undefined ? "notRun" : "done"}
            body={<FixBody view={beforeAfter} labels={labels} />}
        />
    )
}

type CaseCheckBodyProps = CaseDetailProps & { readonly marks: ReadonlyMap<number, ReadonlyArray<NarrationTerm>> }

const CaseCheckBody = (props: CaseCheckBodyProps) => {
    const { detail, labels } = props
    return (
        <>
            {detail.predict === undefined ? null : (
                <PredictBlock
                    predict={detail.predict}
                    skip={labels.predictSkip}
                    onPick={(optionId) => props.onPredict?.(detail.id, optionId)}
                    onSkip={() => props.onPredict?.(detail.id, null)}
                />
            )}
            {detail.run === undefined ? null : <CommandLine command={detail.run} copy={labels.copy} />}
            {detail.timeline === undefined ? null : <RunTimeline view={detail.timeline} />}
            {detail.hints === undefined ? null : (
                <HintLadder
                    levels={detail.hints}
                    marks={props.marks}
                    labels={labels}
                    onOpen={(level) => props.onHint(detail.id, level)}
                />
            )}
            {detail.diff === undefined ? null : <CommandLine command={detail.diff} copy={labels.copy} />}
            {detail.reset === undefined ? null : (
                <Disclosure
                    kind="quiet"
                    headingLevel={4}
                    title={labels.stuckTitle}
                    onExpandedChange={(isExpanded) => {
                        if (isExpanded) props.onSolution?.(detail.id)
                    }}
                    body={
                        <Stack gap="inline">
                            <CommandLine command={detail.reset.command} copy={labels.copy} />
                            <Text tone="muted">{detail.reset.warning}</Text>
                        </Stack>
                    }
                />
            )}
        </>
    )
}

/** What the detail of one case needs. */
type CaseDetailProps = {
    readonly detail: CourseCaseDetailView
    readonly labels: CourseCaseLoopLabels
    readonly onHint: (caseId: string, level: number) => void
    readonly onSolution?: ((caseId: string) => void) | undefined
    /** Called when the learner answers the case's prediction: an option id, or null to skip it. */
    readonly onPredict?: ((caseId: string, optionId: string | null) => void) | undefined
}

/** Renders the expanded detail view of one course case. */
export const CaseDetail = (props: CaseDetailProps) => {
    const { detail, labels } = props
    if (detail.lockedNote !== "") return <Text tone="muted">{detail.lockedNote}</Text>
    const opened = (detail.hints ?? []).filter((each) => each.isOpen)
    const [situation, ...hintMarks] = narrationTermsOf(
        [detail.situation, ...opened.map((each) => each.text)],
        detail.terms,
    )
    const marks = new Map(opened.map((each, index) => [each.level, hintMarks[index] ?? []] as const))
    const checkState = detail.status === "green" ? ("done" as const) : ("waiting" as const)
    const beforeAfter = detail.beforeAfter
    const extra = beforeAfter === undefined ? 0 : 1
    const isStory = beforeAfter !== undefined || detail.isStory === true
    const chaosLine = `${labels.chaosTitle}: ${detail.chaos.length === 0 ? labels.noChaos : detail.chaos.join(" · ")}`
    return (
        <Stack gap="section">
            <Part
                n={1}
                title={isStory ? labels.beforeAfter.storyTitle : labels.situationTitle}
                state="notRun"
                body={
                    <>
                        {detail.question === "" ? null : <InterviewerQuote quote={detail.question} />}
                        {detail.situation === "" ? null : (
                            <Text as="p">
                                <NarrationText text={detail.situation} terms={situation ?? []} />
                            </Text>
                        )}
                        <Text as="p" role="caption" tone="muted">
                            {chaosLine}
                        </Text>
                    </>
                }
            />
            {beforeAfter === undefined ? null : (
                <Part
                    n={2}
                    title={labels.beforeAfter.brokenTitle}
                    state="notRun"
                    body={
                        <>
                            {beforeAfter.after === undefined ? <SideSteps steps={beforeAfter.before.steps} tone="danger" /> : null}
                            <OutcomeLine text={beforeAfter.before.outcome} />
                        </>
                    }
                />
            )}
            <Part
                n={2 + extra}
                title={labels.invariantsTitle}
                state="notRun"
                body={<Checks empty={labels.noInvariants} checks={detail.invariants} />}
            />
            <CaseFixPart beforeAfter={beforeAfter} labels={labels.beforeAfter} />
            <Part
                n={3 + 2 * extra}
                title={labels.checkTitle}
                state={checkState}
                body={<CaseCheckBody {...props} marks={marks} />}
            />
        </Stack>
    )
}
