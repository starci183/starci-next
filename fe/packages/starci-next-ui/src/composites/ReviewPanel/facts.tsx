import { Cluster, DescriptionList, Section, Stack, Text } from "@starci/grammar/common"
import { StateMark } from "../StateMark"
import type { ReviewPanelLabels, ReviewPreviewView } from "./types"

/** What the facts of one item are drawn from. */
type ReviewFactsProps = {
    readonly item: ReviewPreviewView
    readonly labels: ReviewPanelLabels
    readonly isLoading: boolean
}

/** What the item says: part, learner, state, the line in the reader's language and under it in the other, its due time, the proofs and the grade. */
export const ReviewFacts = (props: ReviewFactsProps) => (
    <Stack gap="section">
        <Stack gap="row">
            <Cluster gap="inline" wrap justify="between" align="center">
                <Text role="caption" isLoading={props.isLoading}>
                    {`${props.item.part} · ${props.item.who}`}
                </Text>
                {props.item.state === undefined ? null : (
                    <StateMark state={props.item.runState} label={props.item.state} />
                )}
            </Cluster>
            <Text role="caption">{props.labels.aiLine}</Text>
            <Text as="p" isLoading={props.isLoading}>
                {props.item.line}
            </Text>
            <Text as="p" tone="muted" isLoading={props.isLoading}>
                {props.item.otherLine}
            </Text>
            {props.item.due === undefined ? null : <Text tone="muted">{props.item.due}</Text>}
        </Stack>
        <Section ariaLabel={props.labels.evidenceTitle} isLoading={props.isLoading}>
            <DescriptionList
                isLoading={props.isLoading}
                items={[
                    ...(props.item.evidence.length === 0
                        ? []
                        : [
                              {
                                  id: "evidence",
                                  term: props.labels.evidenceTitle,
                                  description: props.item.evidenceLine,
                              },
                          ]),
                    ...(props.item.criteria.length === 0
                        ? []
                        : [{ id: "grade", term: props.labels.gradeTitle, description: props.item.gradeLine }]),
                ]}
            />
        </Section>
    </Stack>
)
