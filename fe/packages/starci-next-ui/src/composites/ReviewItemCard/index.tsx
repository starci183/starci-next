import { Alert, Badge, Button, Cluster, Select, Stack, SurfaceCard, Text, Textarea } from "@starci/grammar/common"
import { withInlineCode } from "../LessonEssence/inline"
import { ReviewAnswer } from "../ReviewAnswer"
import type { ReviewItemCommands, ReviewItemScreen, ReviewSessionLabels } from "./types"

/** What the item the learner works on needs: the screen, the words, the handlers and whether it is a skeleton. */
type ReviewItemCardProps = {
    readonly item: ReviewItemScreen
    readonly labels: ReviewSessionLabels
    readonly isLoading: boolean
    readonly on: ReviewItemCommands
}

type ClozeProps = {
    readonly item: ReviewItemScreen
    readonly labels: ReviewSessionLabels
    readonly onPick: (n: number, choice: string) => void
}

/** The cloze checks: pick the hidden term among the choices; the check answers at once and calls no AI. */
const Cloze = (props: ClozeProps) =>
    props.item.cloze.length === 0 ? null : (
        <Stack gap="row">
            {props.item.cloze.map((each) => (
                <Stack key={each.n} gap="inline">
                    <Select
                        label={each.label}
                        options={each.choices.map((choice) => ({ id: choice, label: choice }))}
                        value={each.picked ?? null}
                        onValueChange={(choice) => {
                            if (choice !== null) props.onPick(each.n, choice)
                        }}
                    />
                    {each.result === undefined ? null : (
                        <Badge tone={each.result === "correct" ? "success" : "warning"} isDot>
                            {each.result === "correct" ? props.labels.clozeCorrect : props.labels.clozeWrong}
                        </Badge>
                    )}
                </Stack>
            ))}
        </Stack>
    )

type NoticesProps = { readonly issue: ReviewItemScreen["issue"]; readonly labels: ReviewSessionLabels }

/** The notices under the answer box: written grading is not available yet, or the call failed. */
const Notices = (props: NoticesProps) => (
    <>
        {props.issue === "soon" ? (
            <Alert tone="informative" title={props.labels.retrievalSoon} description={props.labels.retrievalSoonNote} />
        ) : null}
        {props.issue === "failed" ? (
            <Alert tone="negative" title={props.labels.saveFailedTitle} description={props.labels.saveFailedBody} />
        ) : null}
    </>
)

type RecallProps = {
    readonly item: ReviewItemScreen
    readonly isLoading: boolean
    readonly labels: ReviewSessionLabels
    readonly on: Pick<ReviewItemCommands, "setNote" | "flip" | "submitAnswer" | "skip">
}

/** The answer box before the flip: the optional note of what the learner remembers, then the one command that shows the answer. */
const Recall = (props: RecallProps) => {
    const isRetrieval = props.item.isRetrieval
    const isSoon = props.item.issue === "soon"
    return (
        <Stack gap="row">
            <Textarea
                label={isRetrieval ? props.labels.retrievalLabel : props.labels.noteLabel}
                placeholder={isRetrieval ? props.labels.retrievalPlaceholder : props.labels.notePlaceholder}
                rows={3}
                value={props.item.note}
                isDisabled={props.item.isFlipping || isSoon}
                {...(props.item.issue === "invalid" ? { isInvalid: true, errorMessage: props.labels.answerError } : {})}
                onValueChange={props.on.setNote}
            />
            <Notices issue={props.item.issue} labels={props.labels} />
            <Cluster gap="inline" wrap align="center">
                {isSoon ? (
                    <Button variant="border" onPress={props.on.skip}>
                        {props.labels.skip}
                    </Button>
                ) : (
                    <Button
                        variant="primary"
                        isPending={props.item.isFlipping}
                        isDisabled={props.isLoading || (isRetrieval && props.item.note.trim() === "")}
                        onPress={isRetrieval ? props.on.submitAnswer : props.on.flip}
                    >
                        {isRetrieval ? props.labels.revealRetrieval : props.labels.flip}
                    </Button>
                )}
                {isRetrieval ? null : <Text role="caption">{props.labels.spaceHint}</Text>}
            </Cluster>
        </Stack>
    )
}

/** One item: where it comes from and what kind it is, the question, the cloze checks, the answer box, then the revealed answer and the grades. */
const ReviewItemBody = (props: ReviewItemCardProps) => {
    if (props.item.isConflict) {
        return (
            <Alert
                tone="cautionary"
                title={props.labels.conflictTitle}
                description={props.labels.conflictBody}
                action={{ label: props.labels.reload, onAction: props.on.reload }}
            />
        )
    }
    if (props.item.back === undefined) {
        return (
            <Stack gap="inline">
                <Cloze item={props.item} labels={props.labels} onPick={props.on.pick} />
                <Recall item={props.item} labels={props.labels} on={props.on} isLoading={props.isLoading} />
            </Stack>
        )
    }
    return <ReviewAnswer item={props.item} labels={props.labels} on={props.on} back={props.item.back} />
}

/** The card of one review item. */
export const ReviewItemCard = (props: ReviewItemCardProps) => (
    <SurfaceCard ariaLabel={props.item.question.replaceAll("`", "")} isLoading={props.isLoading}>
        <Stack gap="row">
            <Cluster gap="inline" wrap align="center">
                <Badge tone="muted">{props.item.sourceLine}</Badge>
                <Text role="caption" isLoading={props.isLoading}>
                    {props.item.kindLine}
                </Text>
            </Cluster>
            <Text as="p" role="label.item" isLoading={props.isLoading}>
                {withInlineCode(props.item.question)}
            </Text>
            <ReviewItemBody {...props} />
        </Stack>
    </SurfaceCard>
)
