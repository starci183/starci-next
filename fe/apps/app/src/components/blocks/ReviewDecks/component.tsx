import {
    Alert,
    Cluster,
    EmptyNotice,
    Page,
    Section,
    Select,
    Stack,
    Tabs,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { ReviewGlyph, SlotView } from "@starci-next/ui"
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
        | "remove"
        | "undo"
        | "emptyAdded"
        | "emptyAddedText"
        | "emptyAddedAction"
        | "errorText"
        | "noMatch"
        | "clearFilters",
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
    /** Why the list is empty: none added yet, or nothing matches the filters. */
    readonly emptyKind: "added" | "noMatch"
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

const rowOf = (deck: ReviewDeckRow, props: ReviewDecksBaseProps): ListRowData => ({
    id: deck.id,
    title: deck.title,
    description: [deck.facts, ...deck.tracks].join(" · "),
    href: deck.href,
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

/** What stands where the decks would: each cause has its own words and its one way on. */
const emptyOf = (props: ReviewDecksBaseProps) => {
    const { labels, emptyKind } = props.props
    if (emptyKind === "noMatch") {
        return (
            <EmptyNotice
                mark="none"
                message={labels.noMatch}
                actionLabel={labels.clearFilters}
                actionVariant="border"
                onAction={props.on.showAll}
            />
        )
    }
    return (
        <EmptyNotice
            media={{ icon: ReviewGlyph }}
            message={labels.emptyAdded}
            description={labels.emptyAddedText}
            actionLabel={labels.emptyAddedAction}
            onAction={props.on.showAll}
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
            isLoading={props.isLoading}
            filter={
                <Cluster gap="inline" wrap justify="between" align="center">
                    <Tabs
                        kind="filter"
                        label={labels.filterLabel}
                        items={filterOptions}
                        selectedKey={filter}
                        onSelect={props.on.setFilter}
                        scrollPreviousLabel={labels.scrollPrevious}
                        scrollNextLabel={labels.scrollNext}
                    />
                    <Select
                        label={labels.trackLabel}
                        isLabelHidden
                        appearance="compact"
                        options={trackOptions}
                        value={track}
                        onValueChange={(next) => props.on.setTrack(next ?? "all")}
                    />
                </Cluster>
            }
            items={props.rows.map((row) => rowOf(row, props))}
            empty={emptyOf(props)}
        />
    )
}

/** Draws the decks list with filter chips, track chips, and per-row add/remove controls. */
export const ReviewDecksBase = (props: ReviewDecksBaseProps) => {
    const { header, labels } = props.props
    const pageHeader: PageHeaderContent = {
        title: header.title,
        titleScale: "standard",
        ...(header.meta === "" ? {} : { meta: header.meta }),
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
        <Page header={pageHeader} measure="reading" isLoading={isLoading}>
            <SlotView
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                errorDescription={labels.errorText}
                emptyIconSource={ReviewGlyph}
                emptyScope="page"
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
