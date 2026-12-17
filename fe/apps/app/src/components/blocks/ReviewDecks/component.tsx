import {
    Alert,
    EmptyNotice,
    Page,
    Section,
    Stack,
    Tabs,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

interface ReviewDeckRow {
    readonly id: string
    readonly title: string
    readonly description: string
    readonly facts: string
    readonly tracks: ReadonlyArray<string>
    readonly isAdded: boolean
    readonly isPending: boolean
    readonly href: string
}

interface ReviewDecksNote {
    readonly text: string
    readonly title: string
    readonly tone: "negative" | "affirmative"
}

type ReviewDecksLabels = Readonly<
    Record<
        | "breadcrumbs"
        | "root"
        | "listTitle"
        | "filterLabel"
        | "trackLabel"
        | "scrollPrevious"
        | "scrollNext"
        | "add"
        | "added"
        | "remove"
        | "undo"
        | "emptyAdded"
        | "emptyAddedText"
        | "emptyAddedAction"
        | "errorText"
        | "noMatch",
        string
    >
>

interface ReviewDecksHeader {
    readonly title: string
    readonly meta: string
    readonly rootHref: string
}

interface ReviewDecksFilterOption {
    readonly id: string
    readonly label: string
    readonly count: number
}

interface ReviewDecksTrackOption {
    readonly id: string
    readonly label: string
}

interface ReviewDecksData {
    readonly header: ReviewDecksHeader
    readonly slot: DataSlot<ReadonlyArray<ReviewDeckRow>>
    readonly placeholder: ReadonlyArray<ReviewDeckRow>
    readonly slotLabels: SlotLabels
    readonly labels: ReviewDecksLabels
    readonly filter: "all" | "added" | "new"
    readonly filterOptions: ReadonlyArray<ReviewDecksFilterOption>
    readonly track: string
    readonly trackOptions: ReadonlyArray<ReviewDecksTrackOption>
    readonly note: ReviewDecksNote | null
    readonly decksHref: string
}

interface ReviewDecksHandlers {
    readonly retry: () => void
    readonly setFilter: (value: string) => void
    readonly setTrack: (value: string) => void
    readonly toggle: (id: string) => void
    readonly undo: () => void
    readonly showAll: () => void
}

/** Props for {@link ReviewDecksBase}: the resolved screen of the decks. */
export interface ReviewDecksBaseProps {
    readonly props: ReviewDecksData
    readonly on: ReviewDecksHandlers
}

interface DeckListProps extends ReviewDecksBaseProps {
    readonly rows: ReadonlyArray<ReviewDeckRow>
    readonly isLoading: boolean
}

const rowOf = (deck: ReviewDeckRow, props: ReviewDecksBaseProps, isLoading: boolean): ListRowData => ({
    id: deck.id,
    title: deck.title,
    description: deck.facts,
    href: deck.href,
    detail: (
        <Stack gap="identity">
            {deck.tracks.length === 0 ? null : (
                <Text role="caption" isLoading={isLoading}>
                    {deck.tracks.join(", ")}
                </Text>
            )}
            <Text tone="muted" isLoading={isLoading}>
                {deck.description}
            </Text>
        </Stack>
    ),
    ...(deck.isAdded ? { badges: [{ label: props.props.labels.added, tone: "success" as const }] } : {}),
    action: {
        label: deck.isAdded ? props.props.labels.remove : props.props.labels.add,
        variant: "border",
        isPending: deck.isPending,
        press: () => props.on.toggle(deck.id),
    },
    actionPlacement: "end",
})

const Note = (props: ReviewDecksBaseProps) => {
    const { note, labels } = props.props
    if (note === null) return null
    return note.tone === "negative" ? (
        <Alert tone="negative" title={note.title} />
    ) : (
        <Alert
            tone="affirmative"
            title={note.title}
            description={note.text}
            action={{ label: labels.undo, onAction: props.on.undo }}
        />
    )
}

const DeckList = (props: DeckListProps) => {
    const { labels, filter, filterOptions, track, trackOptions } = props.props
    return (
        <Section
            kind="list"
            title={labels.listTitle}
            headingLevel={2}
            count={props.rows.length}
            isLoading={props.isLoading}
            filter={
                <>
                    <Tabs
                        kind="filter"
                        label={labels.filterLabel}
                        items={filterOptions}
                        selectedKey={filter}
                        onSelect={props.on.setFilter}
                        scrollPreviousLabel={labels.scrollPrevious}
                        scrollNextLabel={labels.scrollNext}
                    />
                    <Tabs
                        kind="filter"
                        label={labels.trackLabel}
                        items={trackOptions}
                        selectedKey={track}
                        onSelect={props.on.setTrack}
                        scrollPreviousLabel={labels.scrollPrevious}
                        scrollNextLabel={labels.scrollNext}
                    />
                </>
            }
            items={props.rows.map((row) => rowOf(row, props, props.isLoading))}
            empty={
                <EmptyNotice
                    message={labels.emptyAdded}
                    description={labels.emptyAddedText}
                    actionLabel={labels.emptyAddedAction}
                    onAction={props.on.showAll}
                    frame="frameless"
                />
            }
        />
    )
}

/** Draws the decks list with filter chips, track chips, and per-row add/remove controls. */
export const ReviewDecksBase = (props: ReviewDecksBaseProps) => {
    const { header, labels } = props.props
    const pageHeader: PageHeaderContent = {
        title: header.title,
        titleScale: "standard",
        meta: header.meta,
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [
                { id: "review", label: labels.root, href: header.rootHref },
                { id: "decks", label: header.title },
            ],
        },
    }
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page header={pageHeader} isLoading={isLoading}>
            <SlotView
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                errorDescription={labels.errorText}
                onRetry={props.on.retry}
                render={(rows, loading) => (
                    <Stack gap="section">
                        <Note {...props} />
                        <DeckList {...props} rows={rows} isLoading={loading} />
                    </Stack>
                )}
            />
        </Page>
    )
}
