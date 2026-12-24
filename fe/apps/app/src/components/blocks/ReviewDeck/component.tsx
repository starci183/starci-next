import { Alert, Button, EmptyNotice, Page, Section, Stack, Text, type PageHeaderContent } from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

interface ReviewDeckSample {
    readonly id: string
    readonly question: string
    readonly kind: string
}

interface ReviewDeckFigure {
    readonly id: string
    readonly term: string
    readonly value: string
}

interface ReviewDeckView {
    readonly title: string
    readonly meta: string
    readonly description: string
    readonly isAdded: boolean
    readonly figures: ReadonlyArray<ReviewDeckFigure>
    readonly samples: ReadonlyArray<ReviewDeckSample>
}

type ReviewDeckLabels = Readonly<
    Record<
        | "breadcrumbs"
        | "crumbLearn"
        | "root"
        | "decks"
        | "deck"
        | "previewTitle"
        | "previewNote"
        | "queueTitle"
        | "missingTitle"
        | "missingText"
        | "backToDecks"
        | "removeText"
        | "remove"
        | "errorText"
        | "failed",
        string
    >
>

interface ReviewDeckHrefPrimary {
    readonly label: string
    readonly href: string
}

interface ReviewDeckPendingPrimary {
    readonly label: string
    readonly isPending: true
}

interface ReviewDeckAddPrimary {
    readonly label: string
    readonly add: true
}

type ReviewDeckPrimary = ReviewDeckHrefPrimary | ReviewDeckPendingPrimary | ReviewDeckAddPrimary

interface ReviewDeckData {
    readonly slot: DataSlot<ReviewDeckView>
    readonly placeholder: ReviewDeckView
    readonly slotLabels: SlotLabels
    readonly labels: ReviewDeckLabels
    readonly primary: ReviewDeckPrimary
    readonly learnHref: string
    readonly rootHref: string
    readonly decksHref: string
    readonly isRemoving: boolean
    readonly hasWriteError: boolean
}

interface ReviewDeckHandlers {
    readonly retry: () => void
    readonly add: () => void
    readonly remove: () => void
}

/** Props for {@link ReviewDeckBase}: the resolved screen of one deck. */
export interface ReviewDeckBaseProps {
    readonly props: ReviewDeckData
    readonly on: ReviewDeckHandlers
}

interface PreviewProps {
    readonly labels: ReviewDeckLabels
    readonly view: ReviewDeckView
    readonly isLoading: boolean
}

const Primary = (props: ReviewDeckBaseProps) => {
    const { primary } = props.props
    if ("href" in primary) {
        return (
            <Button variant="primary" href={primary.href} endArrow>
                {primary.label}
            </Button>
        )
    }
    if ("isPending" in primary) {
        return (
            <Button variant="primary" isPending isDisabled>
                {primary.label}
            </Button>
        )
    }
    return (
        <Button variant="primary" onPress={props.on.add}>
            {primary.label}
        </Button>
    )
}

const Preview = (props: PreviewProps) => (
    <Section
        kind="list"
        title={props.labels.previewTitle}
        headingLevel={2}
        isLoading={props.isLoading}
        caption={props.labels.previewNote}
        items={props.view.samples.map((card) => ({
            id: card.id,
            title: card.question,
            description: card.kind,
        }))}
        empty={null}
    />
)

/** The deck's place in the learner's queue: what it means to keep it, and the one rare command that takes it out. */
const Removal = (props: ReviewDeckBaseProps) => (
    <Section
        kind="list"
        layout="settings"
        ariaLabel={props.props.labels.queueTitle}
        items={[
            {
                id: "queue",
                title: props.props.labels.queueTitle,
                description: props.props.labels.removeText,
                action: {
                    label: props.props.labels.remove,
                    isPending: props.props.isRemoving,
                    press: props.on.remove,
                },
            },
        ]}
        empty={null}
    />
)

/** The trail of the page: Learn, Review, the decks and the deck, called "Deck" until it is read. */
const trailOf = (props: ReviewDeckBaseProps, title: string): NonNullable<PageHeaderContent["breadcrumbs"]> => ({
    label: props.props.labels.breadcrumbs,
    items: [
        { id: "learn", label: props.props.labels.crumbLearn, href: props.props.learnHref },
        { id: "review", label: props.props.labels.root, href: props.props.rootHref },
        { id: "decks", label: props.props.labels.decks, href: props.props.decksHref },
        { id: "deck", label: title === "" ? props.props.labels.deck : title },
    ],
})

/** Draws one deck: header with trail and primary action, description, figures, sample questions, and removal zone. */
export const ReviewDeckBase = (props: ReviewDeckBaseProps) => {
    const { slot, placeholder, labels } = props.props
    const { isLoading, header } = slotFrameOf<ReviewDeckView, PageHeaderContent>(slot, placeholder, {
        header: (view) => ({
            title: view.title,
            titleScale: "standard",
            meta: view.meta,
            actions: <Primary {...props} />,
            breadcrumbs: trailOf(props, view.title),
        }),
        headerFallback: { title: labels.deck, titleScale: "standard", breadcrumbs: trailOf(props, "") },
    })
    return (
        <Page header={header} measure="reading" isLoading={isLoading}>
            {"isError" in slot && slot.reason === "missing" ? (
                <EmptyNotice
                    scope="page"
                    isError
                    reason="missing"
                    message={labels.missingTitle}
                    description={labels.missingText}
                    actionLabel={labels.backToDecks}
                    actionHref={props.props.decksHref}
                    actionEndArrow
                />
            ) : (
                <SlotView<ReviewDeckView>
                    slot={slot}
                    placeholder={placeholder}
                    labels={props.props.slotLabels}
                    errorDescription={labels.errorText}
                    emptyDescription={labels.missingText}
                    emptyAction={{ label: labels.backToDecks, href: props.props.decksHref }}
                    onRetry={props.on.retry}
                    render={(each, loading) => (
                        <Stack gap="region">
                            {props.props.hasWriteError ? <Alert tone="negative" title={labels.failed} /> : null}
                            <Text as="p" isLoading={loading}>
                                {each.description}
                            </Text>
                            <Section
                                kind="figures"
                                ariaLabel={each.title}
                                isLoading={loading}
                                items={each.figures.map((figure) => ({
                                    id: figure.id,
                                    term: figure.term,
                                    value: figure.value,
                                }))}
                            />
                            <Preview labels={labels} view={each} isLoading={loading} />
                            {each.isAdded ? <Removal {...props} /> : null}
                        </Stack>
                    )}
                />
            )}
        </Page>
    )
}
