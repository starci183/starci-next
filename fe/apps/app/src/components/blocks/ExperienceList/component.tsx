import {
    Alert,
    EmptyNotice,
    Page,
    PageToolbar,
    Section,
    Select,
    Stack,
    Switch,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { ExperienceGlyph, ExperienceLineDialogs, SlotView, type ExperienceLineDraft } from "@starci-next/ui"
import {
    slotFrameOf,
    type ExperienceCardView,
    type ExperienceListActions,
    type ExperienceListBaseProps,
    type ExperienceListLabels,
    type ExperienceListView,
} from "@/modules/types"

export type { ExperienceListActions, ExperienceListBaseProps, ExperienceListLabels } from "@/modules/types"

interface ReadyProps {
    readonly view: ExperienceListView
    readonly labels: ExperienceListLabels
    readonly on: ExperienceListActions
    readonly source: string
    readonly isLoading: boolean
}
interface FirstVisitProps {
    readonly view: ExperienceListView
    readonly labels: ExperienceListLabels
    readonly on: ExperienceListActions
    readonly isLoading: boolean
}

/** Whether an item waits on the learner: it was returned, or its drafted line is ready to be sent. */
const isWaiting = (card: ExperienceCardView): boolean => card.isReturned || card.edit !== undefined

/** The words of one line under a title, the empty ones left out. */
const joinedWords = (parts: ReadonlyArray<string | undefined>): string =>
    parts.filter((part) => part !== undefined && part.trim() !== "").join(" · ")

/** The line under an item that waits: where it comes from, when, and what the grade said. */
const waitingSummaryOf = (card: ExperienceCardView): string =>
    joinedWords([card.source, card.subtitle, card.dateText, ...(card.edit?.chips.map((chip) => chip.label) ?? [])])

/** The line under an item that asks nothing now: source, date (with who signed), proofs, what comes next. */
const settledSummaryOf = (card: ExperienceCardView): string =>
    joinedWords([card.source, card.subtitle, card.dateText, ...card.tags.map((tag) => tag.label), card.note])

/** The page header: the trail through Profile, the event line and the state tabs. */
const experienceHeaderOf = (props: ExperienceListBaseProps): PageHeaderContent => {
    const { labels, meta, tabs, tab } = props.props
    return {
        breadcrumbs: {
            label: labels.crumbLabel,
            items: [
                { id: "profile", label: labels.crumbProfile, href: labels.crumbHref },
                { id: "experience", label: labels.title },
            ],
        },
        title: labels.title,
        titleScale: "standard",
        ...(meta === undefined ? {} : { meta }),
        ...(tabs === undefined
            ? {}
            : {
                  tabs: {
                      label: labels.tabsLabel,
                      kind: "views" as const,
                      items: tabs,
                      selectedKey: tab,
                      onSelect: props.on.selectTab,
                  },
              }),
    }
}

/** The words under a row: a verified item's code on its own line (it is read out and copied whole), what a failed write said, and the note the reviewer returned the item with. */
const detailOf = (card: ExperienceCardView, labels: ExperienceListLabels): Pick<ListRowData, "detail"> =>
    card.verified === undefined && card.returnNote === undefined && card.notice === undefined
        ? {}
        : {
              detail: (
                  <Stack gap="row">
                      {card.verified === undefined ? null : (
                          <Text tone="muted">{`${labels.codeLabel} ${card.verified.code}`}</Text>
                      )}
                      {card.returnNote === undefined ? null : (
                          <Alert tone="cautionary" title={labels.returnedNote} description={card.returnNote} />
                      )}
                      {card.notice === undefined ? null : <Alert tone="negative" title={card.notice} />}
                  </Stack>
              ),
          }

/** The row of an item that waits on the learner, with the one press that opens its line. */
const waitingRowOf = (card: ExperienceCardView, isFirst: boolean, props: ReadyProps): ListRowData => ({
    id: card.itemId,
    title: card.title,
    description: card.runState === undefined ? `${card.state} · ${waitingSummaryOf(card)}` : waitingSummaryOf(card),
    ...(card.runState === undefined ? {} : { badges: [{ label: card.state, state: card.runState }] }),
    ...detailOf(card, props.labels),
    action: {
        label: card.isReturned ? props.labels.reopen : (card.edit?.sendLabel ?? props.labels.reopen),
        variant: isFirst ? "primary" : "border",
        isPending: card.isBusy,
        press: () => props.on.startEdit(card.itemId),
    },
})

/** The row of an item that asks nothing of the learner now; a verified one carries its public switch and its link. */
const itemRowOf = (card: ExperienceCardView, props: ReadyProps): ListRowData => {
    const { labels, on } = props
    const verified = card.verified
    return {
        id: card.itemId,
        title: card.title,
        description: card.runState === undefined ? `${card.state} · ${settledSummaryOf(card)}` : settledSummaryOf(card),
        ...(card.runState === undefined ? {} : { badges: [{ label: card.state, state: card.runState }] }),
        ...detailOf(card, labels),
        ...(verified === undefined
            ? {}
            : {
                  control: (
                      <Switch
                          kind="compact"
                          label={labels.shown}
                          description={labels.shownHint}
                          isSelected={verified.isShown}
                          isDisabled={card.isBusy}
                          onSelectedChange={() => on.toggleShown(card.itemId)}
                      />
                  ),
                  action: {
                      label: verified.isCopied ? labels.copiedLink : labels.copyLink,
                      variant: "border",
                      press: () => on.copyLink(card.itemId, verified.url),
                  },
              }),
    }
}

/** What waits on the learner: returned and sendable items, then the finished patterns not yet claimed. */
const Waiting = (props: ReadyProps) => {
    const cards = props.view.cards
        .filter((card) => isWaiting(card))
        .sort((a, b) => Number(b.isReturned) - Number(a.isReturned))
    const rows = [
        ...cards.map((card, index) => waitingRowOf(card, index === 0, props)),
        ...props.view.claims.map((claim, index): ListRowData => ({
            id: claim.patternId,
            title: claim.title,
            description: claim.description,
            ...(claim.notice === undefined ? {} : { detail: <Alert tone="negative" title={claim.notice} /> }),
            action: {
                label: claim.notice === undefined ? props.labels.claimAction : props.labels.claimRetry,
                variant: cards.length === 0 && index === 0 ? "primary" : "border",
                isPending: claim.isBusy,
                press: () => props.on.claim(claim.patternId),
            },
        })),
    ]
    if (rows.length === 0) return null
    const { waitingTitle } = props.labels
    return (
        <Section
            kind="list"
            title={waitingTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={rows}
            empty={null}
        />
    )
}

const Items = (props: ReadyProps) => {
    const settled = props.view.cards.filter((card) => !isWaiting(card))
    return (
        <Stack gap="region">
            <PageToolbar
                label={props.labels.sourcesLabel}
                isLoading={props.isLoading}
                filters={
                    <Select
                        label={props.labels.sourcesLabel}
                        isLabelHidden
                        appearance="compact"
                        prefix={`${props.labels.sourcesLabel}:`}
                        isLoading={props.isLoading}
                        value={props.source}
                        onValueChange={(next) => props.on.selectSource(next ?? "all")}
                        options={props.view.sources.map((source) => ({
                            id: source.id,
                            label: `${source.label} (${source.count})`,
                        }))}
                    />
                }
            />
            <Waiting {...props} />
            {props.view.cards.length + props.view.claims.length === 0 ? (
                <EmptyNotice
                    mark="none"
                    message={props.labels.emptyTabTitle}
                    actionLabel={props.labels.clearFilters}
                    actionVariant="border"
                    onAction={props.on.clearFilters}
                />
            ) : null}
            {settled.length === 0 ? null : (
                <Section
                    kind="list"
                    title={props.labels.itemsTitle}
                    headingLevel={2}
                    isLoading={props.isLoading}
                    items={settled.map((card) => itemRowOf(card, props))}
                    empty={null}
                />
            )}
        </Stack>
    )
}

const FirstVisit = (props: FirstVisitProps) => (
    <Stack gap="region">
        <EmptyNotice
            media={{ icon: ExperienceGlyph }}
            message={props.labels.firstTitle}
            description={props.labels.firstText}
        />
        <Waiting view={props.view} labels={props.labels} on={props.on} source="all" isLoading={props.isLoading} />
        <Section
            kind="list"
            title={props.labels.waysLabel}
            headingLevel={2}
            isLoading={props.isLoading}
            items={(props.view.ways ?? []).map((way): ListRowData => ({ ...way }))}
            empty={null}
        />
    </Stack>
)

/** The line the editor holds, or nothing when the item has none to send. */
const draftOf = (card: ExperienceCardView | undefined): ExperienceLineDraft | undefined =>
    card?.edit === undefined
        ? undefined
        : {
              itemId: card.itemId,
              summary: joinedWords([card.source, card.title, ...card.edit.chips.map((chip) => chip.label)]),
              returnNote: card.returnNote,
              vi: card.edit.vi,
              en: card.edit.en,
              sendLabel: card.edit.sendLabel,
              isBusy: card.isBusy,
          }

/** Draws Experience: trail Profile / Experience, state tabs, what waits, the other items, and the edit and confirm dialogs. */
export const ExperienceListBase = (props: ExperienceListBaseProps) => {
    const { labels, confirmLine, source, editorId, slot } = props.props
    const header = experienceHeaderOf(props)
    const { isLoading } = slotFrameOf(slot, props.props.placeholder)
    const editing = "items" in slot ? slot.items.cards.find((card) => card.itemId === editorId) : undefined
    return (
        <Page measure="reading" isLoading={isLoading} header={header}>
            <SlotView
                scope="page"
                onRetry={props.on.retry}
                labels={props.props.slotLabels}
                placeholder={props.props.placeholder}
                slot={slot}
                emptyIconSource={ExperienceGlyph}
                emptyScope="page"
                render={(view, loading) =>
                    view.ways === undefined ? (
                        <Items view={view} labels={labels} on={props.on} source={source} isLoading={loading} />
                    ) : (
                        <FirstVisit view={view} labels={labels} on={props.on} isLoading={loading} />
                    )
                }
            />
            <ExperienceLineDialogs
                draft={draftOf(editing)}
                labels={labels}
                on={props.on}
                confirmLine={confirmLine}
                isConfirmOpen={props.props.isConfirmOpen}
            />
        </Page>
    )
}
