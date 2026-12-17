import { Alert, Button, Page, Section, Stack, Text, type PageHeaderContent } from "@starci/grammar/common"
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
        | "root"
        | "decks"
        | "previewTitle"
        | "previewNote"
        | "removeTitle"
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
            <Button variant="primary" href={primary.href}>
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

const Removal = (props: ReviewDeckBaseProps) => (
    <Section title={props.props.labels.removeTitle} headingLevel={2}>
        <Stack gap="inline">
            <Text tone="muted">{props.props.labels.removeText}</Text>
            <Button variant="border" isPending={props.props.isRemoving} onPress={props.on.remove}>
                {props.props.labels.remove}
            </Button>
        </Stack>
    </Section>
)

/** The trail of the page: Review, the decks and, once the deck is read, the deck itself. */
const trailOf = (
    props: ReviewDeckBaseProps,
    title: string | undefined,
): NonNullable<PageHeaderContent["breadcrumbs"]> => ({
    label: props.props.labels.breadcrumbs,
    items: [
        { id: "review", label: props.props.labels.root, href: props.props.rootHref },
        { id: "decks", label: props.props.labels.decks, href: props.props.decksHref },
        ...(title === undefined ? [] : [{ id: "deck", label: title }]),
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
        headerFallback: { title: labels.decks, titleScale: "standard", breadcrumbs: trailOf(props, undefined) },
    })
    return (
        <Page header={header} isLoading={isLoading}>
            <SlotView<ReviewDeckView>
                slot={slot}
                placeholder={placeholder}
                labels={props.props.slotLabels}
                errorDescription={labels.errorText}
                onRetry={props.on.retry}
                render={(each, loading) => (
                    <Stack gap="region">
                        <Text as="p">{each.description}</Text>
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
                        {props.props.hasWriteError ? <Alert tone="negative" title={labels.failed} /> : null}
                    </Stack>
                )}
            />
        </Page>
    )
}
