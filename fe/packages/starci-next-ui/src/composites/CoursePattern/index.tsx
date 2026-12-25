import { Cluster, IconTile, Section, Stack, Text } from "@starci/grammar/common"
import { ITEM_TILE } from "../../leaves/Icon"
import { InterviewerQuote, NarrationText, Narrator, narrationTermsOf, type NarrationTerm } from "../Narration"
import type { CoursePatternLabels, CoursePatternStepView, CoursePatternView } from "./types"

export type { CoursePatternLabels, CoursePatternStepView, CoursePatternView } from "./types"

type CoursePatternProps = {
    readonly view: CoursePatternView
    readonly labels: CoursePatternLabels
    readonly isLoading?: boolean
}

type RecallProps = { readonly view: CoursePatternView; readonly isLoading: boolean }

type StepRowProps = {
    readonly step: CoursePatternStepView
    readonly terms: ReadonlyArray<NarrationTerm>
    readonly isLoading: boolean
}

/**
 * The recall: the line that points back to the first page, then the interview question itself as the one big line with who asked it, the
 * way the intro set it, so the learner reads the same words they could not answer then; then the mentor (photo and label) retells what
 * the learner did. The retelling is one section: a keyword is marked where it first stands in it.
 */
const Recall = (props: RecallProps) => {
    const { view } = props
    const marks = narrationTermsOf(view.retell, view.terms)
    return (
        <Stack gap="section">
            <Text as="p" tone="muted" isLoading={props.isLoading}>
                {view.lead}
            </Text>
            {view.question === "" && view.retell.length === 0 ? null : (
                <Narrator
                    narrator={view.narrator}
                    body={
                        <>
                            {view.question === "" ? null : <InterviewerQuote quote={view.question} />}
                            {view.retell.map((paragraph, index) => (
                                <Text key={paragraph} as="p" role="reading.body">
                                    <NarrationText text={paragraph} terms={marks[index] ?? []} />
                                </Text>
                            ))}
                        </>
                    }
                />
            )}
        </Stack>
    )
}

type StepRow2 = { readonly labels: CoursePatternLabels }

/**
 * One line of the follow-up questions (owner 2026-11-28): the round 24 leads it (the tick once passed, the empty circle before), then the
 * question, then, once the question passed (the server sends the recap only then), what the learner did and what users gain, each after its
 * muted name, and the English name as an accent badge; a question not passed yet says so in one muted line.
 */
const StepRow = (props: StepRowProps & StepRow2) => {
    const { step, isLoading, labels } = props
    // The question is the interviewer's (plain); what the learner did and gains is narration, one section per row.
    const [did, gain] = narrationTermsOf([step.did, step.gain], props.terms)
    const hasRecap = step.did !== "" || step.gain !== ""
    return (
        <Cluster gap="inline" align="start" wrap={false}>
            {/* A line of the list's content: the round 24 (owner 2026-11-28), the tick once passed, the empty circle before. */}
            <IconTile
                state={step.isGreen ? "done" : "notRun"}
                ariaLabel={step.stateLabel}
                isLoading={isLoading}
                {...ITEM_TILE}
            />
            <Stack gap="identity">
                <Text as="p" isStrong isLoading={isLoading}>
                    {step.question}
                </Text>
                {hasRecap ? null : (
                    <Text as="p" role="caption" tone="muted">
                        {labels.lockedNote}
                    </Text>
                )}
                {step.did === "" ? null : (
                    <Text as="p">
                        <Text as="span" tone="muted">{`${labels.didLabel}: `}</Text>
                        <NarrationText text={step.did} terms={did ?? []} />
                    </Text>
                )}
                {step.gain === "" ? null : (
                    <Text as="p">
                        <Text as="span" tone="muted">{`${labels.gainLabel}: `}</Text>
                        <NarrationText text={step.gain} terms={gain ?? []} />
                    </Text>
                )}
                {step.englishName === "" ? null : (
                    <span lang="en">
                        <Text tone="muted">{step.englishName}</Text>
                    </span>
                )}
            </Stack>
        </Cluster>
    )
}

/**
 * The main column of the recap page, as a mentor closes a lesson: the interview question recalled, the retelling, the concept named for the
 * first time, one row per question the interviewer pressed with what the learner did, and the full answer the learner can give now. The
 * progress card that leads to the submission stands in the page's rail, drawn by the app.
 */
export const CoursePattern = (props: CoursePatternProps) => {
    const { view, labels } = props
    const isLoading = props.isLoading === true
    const hasEnglish = view.steps.some((step) => step.englishName !== "")
    // "You have now answered" is said only while every question is passed; a step broken again keeps the answer under a plain title.
    const isAnswered = view.steps.length > 0 && view.steps.every((step) => step.isGreen)
    return (
        // The main column of a split page: the reading measure keeps the text
        // readable and centres it in the grid's fluid track, while the rail stays pinned to the right edge.
        <Stack gap="region" measure="reading">
            <Recall view={view} isLoading={isLoading} />
            {view.concept === "" ? null : (
                <Section title={labels.conceptTitle} headingLevel={2} caption={labels.conceptNote}>
                    <Stack gap="identity">
                        <Text as="p" role="title.section">
                            {view.concept}
                        </Text>
                        {view.conceptBrief === "" ? null : <Text as="p">{view.conceptBrief}</Text>}
                    </Stack>
                </Section>
            )}
            <Section
                title={labels.stepsTitle}
                caption={hasEnglish ? `${labels.stepsNote} ${labels.englishNote}` : labels.stepsNote}
                headingLevel={2}
                isLoading={isLoading}
            >
                {view.steps.length === 0 ? (
                    <Text as="p" tone="muted">
                        {labels.stepsEmpty}
                    </Text>
                ) : (
                    <Stack gap="inline">
                        {view.steps.map((step) => (
                            <StepRow
                                key={step.id}
                                step={step}
                                terms={view.terms}
                                isLoading={isLoading}
                                labels={labels}
                            />
                        ))}
                    </Stack>
                )}
            </Section>
            {view.answer === "" ? null : (
                <Section title={isAnswered ? labels.answerTitle : labels.answerOpenTitle} headingLevel={2}>
                    <Text as="p">{view.answer}</Text>
                </Section>
            )}
        </Stack>
    )
}
