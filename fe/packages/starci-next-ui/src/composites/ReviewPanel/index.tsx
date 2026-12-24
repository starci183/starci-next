import {
    Accordion,
    Alert,
    EmptyNotice,
    Section,
    Stack,
    SurfaceCard,
    Text,
    type AccordionItem,
} from "@starci/grammar/common"
import { ReviewDecisionCard, type ReviewPanelActions, type ReviewPanelDecision } from "../ReviewDecisionCard"
import { ReviewFacts } from "./facts"
import type { ReviewPanelLabels, ReviewPreviewView } from "./types"

export type {
    ReviewCriterionView,
    ReviewEvidenceView,
    ReviewHistoryView,
    ReviewPanelLabels,
    ReviewPreviewView,
} from "./types"

/** Props for {@link ReviewPanel}. */
type ReviewPanelProps = {
    readonly item: ReviewPreviewView | undefined
    readonly labels: ReviewPanelLabels
    readonly decision: ReviewPanelDecision
    readonly on: ReviewPanelActions
    /** The item is a placeholder: its lines draw as bones. */
    readonly isLoading?: boolean
}

/** What a part of the panel draws: one item and the words. */
type ReviewPartProps = { readonly item: ReviewPreviewView; readonly labels: ReviewPanelLabels }

/** What the item card draws: the item, the words, the decision state and the commands. */
type ReviewCardProps = {
    readonly isLoading?: boolean | undefined
    readonly item: ReviewPreviewView
    readonly labels: ReviewPanelLabels
    readonly decision: ReviewPanelDecision
    readonly on: ReviewPanelActions
}

/** The criteria one by one, the defense questions and the audit trail: support for the decision, closed, each with its answer. */
const detailsOf = (props: ReviewPartProps): ReadonlyArray<AccordionItem> => [
    ...(props.item.criteria.length === 0
        ? []
        : [
              {
                  id: "criteria",
                  title: props.labels.criteriaTitle,
                  content: (
                      <Section
                          kind="list"
                          ariaLabel={props.labels.criteriaTitle}
                          items={props.item.criteria.map((criterion) => ({
                              id: criterion.id,
                              title: criterion.criterion,
                              ...(criterion.tone === "success"
                                  ? { description: criterion.level }
                                  : { badges: [{ label: criterion.level, tone: criterion.tone }] }),
                          }))}
                          empty={null}
                      />
                  ),
              },
          ]),
    ...(props.item.defense.length === 0
        ? []
        : [
              {
                  id: "defense",
                  title: props.labels.defenseTitle,
                  summary: props.item.defenseSummary,
                  content: (
                      <Stack gap="row">
                          {props.item.defense.map((question) => (
                              <Text as="p" key={question}>
                                  {question}
                              </Text>
                          ))}
                      </Stack>
                  ),
              },
          ]),
    ...(props.item.history.length === 0
        ? []
        : [
              {
                  id: "history",
                  title: props.labels.historyTitle,
                  summary: props.item.historySummary,
                  content: (
                      <Stack gap="row">
                          {props.item.history.map((row) => (
                              <Stack key={row.id} gap="identity">
                                  <Text as="p">{row.text}</Text>
                                  {row.note === undefined ? null : <Text role="caption">{row.note}</Text>}
                              </Stack>
                          ))}
                      </Stack>
                  ),
              },
          ]),
]

/** The item with the decision it waits for in one card; an item that is only read stands on the ground, with no card. */
const ReviewItemFace = (props: ReviewCardProps) => {
    const isLoading = props.isLoading === true
    const facts = <ReviewFacts item={props.item} labels={props.labels} isLoading={isLoading} />
    if (!props.item.isOpen && !props.item.canRevoke) {
        return (
            <Section ariaLabel={props.item.part} isLoading={isLoading}>
                {facts}
            </Section>
        )
    }
    return (
        <SurfaceCard ariaLabel={props.item.part} isLoading={isLoading}>
            <Stack gap="section">
                {facts}
                <ReviewDecisionCard
                    isOpen={props.item.isOpen}
                    canRevoke={props.item.canRevoke}
                    who={props.item.who}
                    labels={props.labels}
                    decision={props.decision}
                    on={props.on}
                />
            </Stack>
        </SurfaceCard>
    )
}

/** The item a signer decides: its card, what the last decision did, then the folded support. */
const ReviewItemCard = (props: ReviewCardProps) => {
    const details = detailsOf({ item: props.item, labels: props.labels })
    return (
        <Stack gap="section">
            <ReviewItemFace {...props} />
            {props.decision.outcome === undefined ? null : (
                <Alert tone={props.decision.outcome.tone} title={props.decision.outcome.text} />
            )}
            {details.length === 0 ? null : <Accordion label={props.labels.detailsLabel} items={details} />}
        </Stack>
    )
}

/**
 * The review panel of one experience item (the queue's detail side and /review-queue/{itemId}): the line the AI drafted, the
 * evidence and the grade in one glance with Return with a note and Verify, or Revoke for the teacher on a verified item; the
 * criteria, the defense questions and the history stay folded below. With no item it says how to pick one.
 */
export const ReviewPanel = (props: ReviewPanelProps) =>
    props.item === undefined ? (
        <EmptyNotice mark="none" message={props.labels.previewEmpty} />
    ) : (
        <ReviewItemCard
            item={props.item}
            labels={props.labels}
            decision={props.decision}
            on={props.on}
            isLoading={props.isLoading}
        />
    )
